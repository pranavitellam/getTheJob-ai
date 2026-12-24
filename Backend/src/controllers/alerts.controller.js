const crypto = require("node:crypto")
const alertModel = require("../models/alert.model")
const userModel = require("../models/user.model")
const applicationModel = require("../models/application.model")
const { SKILLS } = require("../intelligence/taxonomy")
const { buildDigest, renderEmail } = require("../services/digest")
const mailer = require("../services/mailer")
const jobs = require("../routes/jobs")

const NAMES = Object.fromEntries(SKILLS.map(([id, name]) => [id, name]))
const VALID_SKILLS = new Set(Object.keys(NAMES))
const TEST_GAP = 10 * 60 * 1000 // one test email per 10 minutes
const appUrl = () => (process.env.APP_URL || process.env.CLIENT_URL.split(",")[0]).trim().replace(/\/+$/, "")
const unsubscribeUrl = token => `${appUrl()}/api/alerts/unsubscribe?token=${token}`

// Never send the token or the list of seen links to the browser.
const view = alert => alert && {
    enabled: alert.enabled, role: alert.role, locations: alert.locations, level: alert.level, minScore: alert.minScore,
    includeReminders: alert.includeReminders, skills: alert.skills, lastSentAt: alert.lastSentAt, consentAt: alert.consentAt,
}

function settingsFrom(body = {}) {
    return {
        role: String(body.role || "").slice(0, 100),
        locations: (Array.isArray(body.locations) ? body.locations : []).map(l => String(l).trim().slice(0, 60)).filter(Boolean).slice(0, 5),
        level: ["fresher", "junior", "experienced"].includes(body.level) ? body.level : "fresher",
        minScore: Number(body.minScore) === 70 ? 70 : 50,
        includeReminders: body.includeReminders !== false,
        skills: (Array.isArray(body.skills) ? body.skills : []).filter(id => VALID_SKILLS.has(id)).slice(0, 150),
        profileText: String(body.profileText || "").slice(0, 4000),
    }
}

async function getController(req, res) {
    const [alert, user] = await Promise.all([alertModel.findOne({ user: req.user.id }), userModel.findById(req.user.id)])
    res.json({ alert: view(alert), email: user?.email, emailReady: mailer.ready() })
}

async function saveController(req, res) {
    const settings = settingsFrom(req.body)
    if (!settings.skills.length) return res.status(400).json({ message: "Add your résumé on the jobs page first, so alerts know your skills." })
    let alert = await alertModel.findOne({ user: req.user.id })
    if (!alert && req.body?.consent !== true) return res.status(400).json({ message: "Please agree to receive the daily email." })
    if (!alert) alert = new alertModel({ user: req.user.id, consentAt: new Date(), unsubscribeToken: crypto.randomBytes(24).toString("hex") })
    if (!alert.enabled && req.body?.consent === true) alert.consentAt = new Date()
    Object.assign(alert, settings, { enabled: true })
    await alert.save()
    res.json({ alert: view(alert) })
}

async function turnOffController(req, res) {
    await alertModel.updateOne({ user: req.user.id }, { $set: { enabled: false } })
    res.json({ alert: view(await alertModel.findOne({ user: req.user.id })) })
}

async function digestFor(alert) {
    const feed = await jobs.getFeed()
    const applications = alert.includeReminders ? await applicationModel.find({ user: alert.user }) : []
    return buildDigest({ alert, jobs: feed.jobs, names: NAMES, applications })
}

async function previewController(req, res) {
    const alert = await alertModel.findOne({ user: req.user.id })
    if (!alert) return res.status(404).json({ message: "Turn on alerts first." })
    const digest = await digestFor(alert)
    res.json({
        total: digest.total, reminders: digest.reminders.length,
        matches: digest.matches.map(m => ({ title: m.job.title, company: m.job.company, url: m.job.url, band: m.band, score: m.score })),
    })
}

async function testController(req, res) {
    if (!mailer.ready()) return res.status(503).json({ message: "Email isn’t set up on the server yet." })
    const alert = await alertModel.findOne({ user: req.user.id, enabled: true })
    if (!alert) return res.status(404).json({ message: "Turn on alerts first." })
    if (alert.lastTestAt && Date.now() - alert.lastTestAt < TEST_GAP) return res.status(429).json({ message: "You can send one test email every 10 minutes." })
    const user = await userModel.findById(req.user.id)
    const digest = await digestFor(alert)
    const email = renderEmail({ username: user.username, digest, names: NAMES, appUrl: appUrl(), unsubscribeUrl: unsubscribeUrl(alert.unsubscribeToken), alert })
    alert.lastTestAt = new Date()
    await alert.save()
    await mailer.send({ to: user.email, ...email, subject: "[Test] " + email.subject, unsubscribeUrl: unsubscribeUrl(alert.unsubscribeToken) })
    res.json({ sent: true, to: user.email })
}

// Public link from the email footer. GET shows a page; POST is the one-click button in mail apps.
async function unsubscribeController(req, res) {
    const token = String(req.query.token || "")
    const ok = /^[a-f0-9]{48}$/.test(token) &&
        (await alertModel.updateOne({ unsubscribeToken: token }, { $set: { enabled: false } })).matchedCount > 0
    if (req.method === "POST") return res.status(ok ? 200 : 404).end()
    res.status(ok ? 200 : 404).type("html").send(`<!doctype html><meta name="viewport" content="width=device-width">
<body style="font-family:Arial,sans-serif;max-width:520px;margin:12vh auto;padding:0 20px;color:#232d27">
<h1 style="font-family:Georgia,serif;color:#0c493b">${ok ? "Job alerts turned off" : "Link not recognised"}</h1>
<p>${ok ? "You won’t get daily job emails any more. You can turn them on again on the jobs page." : "This unsubscribe link is invalid or has already been used."}</p>
<p><a href="${appUrl()}/?jobs=1" style="color:#0c493b">Go to GetTheJob</a></p></body>`)
}

// Daily run, called by the scheduler with the CRON_SECRET.
async function runController(req, res) {
    const secret = process.env.CRON_SECRET
    if (!secret) return res.status(503).json({ message: "CRON_SECRET not set" })
    const given = Buffer.from(req.get("Authorization") || "")
    const expected = Buffer.from("Bearer " + secret)
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return res.status(401).json({ message: "Unauthorized" })
    if (!mailer.ready()) return res.status(503).json({ message: "SMTP not configured" })

    const today = new Date().toISOString().slice(0, 10)
    const result = { checked: 0, sent: 0, nothingNew: 0, failed: 0 }
    const alerts = await alertModel.find({ enabled: true })
    for (const alert of alerts) {
        if (alert.lastSentAt?.toISOString().slice(0, 10) === today) continue // already sent today
        result.checked++
        try {
            const digest = await digestFor(alert)
            if (!digest.matches.length && !digest.reminders.length) { result.nothingNew++; continue }
            const user = await userModel.findById(alert.user)
            if (!user) continue
            const link = unsubscribeUrl(alert.unsubscribeToken)
            await mailer.send({ to: user.email, ...renderEmail({ username: user.username, digest, names: NAMES, appUrl: appUrl(), unsubscribeUrl: link, alert }), unsubscribeUrl: link })
            alert.seenUrls = [...alert.seenUrls, ...digest.matches.map(m => m.job.url)].slice(-3000)
            alert.lastSentAt = new Date()
            await alert.save()
            result.sent++
        } catch (err) {
            result.failed++
            console.error("Alert send failed", err.name, err.code || "")
        }
    }
    res.json(result)
}

module.exports = { getController, saveController, turnOffController, previewController, testController, unsubscribeController, runController, settingsFrom }
