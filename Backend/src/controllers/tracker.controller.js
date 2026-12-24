const applicationModel = require("../models/application.model")
const interviewReportModel = require("../models/interviewReport.model")

const STATUSES = ["saved", "applied", "interview", "offer", "rejected", "withdrawn"]
const DAY = 86400000
// Only these fields can come from the browser; user, history and dates are set here.
const EDITABLE = ["title", "company", "location", "jobUrl", "status", "deadline", "followUp", "resumeVersion", "notes", "interviewReport", "match"]

function pick(body = {}) {
    const data = {}
    for (const key of EDITABLE) if (key in body) data[key] = body[key]
    for (const key of ["deadline", "followUp", "interviewReport"]) if (data[key] === "") data[key] = null
    if (data.match && (typeof data.match !== "object" || Array.isArray(data.match)))
        delete data.match
    else if (data.match) data.match = { band: String(data.match.band || "").slice(0, 20), score: Number(data.match.score) || 0 }
    return data
}

// The linked interview plan must belong to the same user.
async function planIsOwn(data, userId) {
    if (!data.interviewReport) return true
    return !!(await interviewReportModel.findOne({ _id: data.interviewReport, user: userId }).select("_id"))
}

// Moving to "applied" records the date and suggests a follow-up a week later.
function applyStatus(application, status, now = Date.now()) {
    if (!status || status === application.status && application.history?.length) return
    application.status = status
    application.history = [...(application.history || []), { status, at: new Date(now) }]
    if (status === "applied" && !application.appliedAt) {
        application.appliedAt = new Date(now)
        if (!application.followUp) application.followUp = new Date(now + 7 * DAY)
    }
}

async function listController(req, res) {
    const applications = await applicationModel.find({ user: req.user.id }).sort({ updatedAt: -1 })
    res.json({ applications })
}

async function createController(req, res) {
    const data = pick(req.body)
    if (data.status && !STATUSES.includes(data.status)) return res.status(400).json({ message: "Unknown status" })
    if (!(await planIsOwn(data, req.user.id))) return res.status(404).json({ message: "Interview plan not found." })
    const { status = "saved", ...rest } = data
    const application = { ...rest, user: req.user.id, history: [] }
    applyStatus(application, status)
    try {
        const created = await applicationModel.create(application)
        res.status(201).json({ application: created })
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: "This job is already in your tracker." })
        throw err
    }
}

async function updateController(req, res) {
    const application = await applicationModel.findOne({ _id: req.params.id, user: req.user.id })
    if (!application) return res.status(404).json({ message: "Application not found." })
    const data = pick(req.body)
    if (data.status && !STATUSES.includes(data.status)) return res.status(400).json({ message: "Unknown status" })
    if (!(await planIsOwn(data, req.user.id))) return res.status(404).json({ message: "Interview plan not found." })
    const { status, ...rest } = data
    Object.assign(application, rest)
    applyStatus(application, status)
    await application.save()
    res.json({ application })
}

async function deleteController(req, res) {
    const result = await applicationModel.deleteOne({ _id: req.params.id, user: req.user.id })
    if (!result.deletedCount) return res.status(404).json({ message: "Application not found." })
    res.status(204).end()
}

module.exports = { listController, createController, updateController, deleteController, applyStatus }
