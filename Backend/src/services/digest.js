// Builds the daily alert email: new openings that match the user's profile,
// plus deadlines and follow-ups from the application tracker.
const { scoreJobs } = require("../intelligence/score")

const MAX_JOBS = 10
const DAY = 86400000
const clean = text => String(text || "").toLowerCase().replace(/bangalore/g, "bengaluru").replace(/gurgaon/g, "gurugram")
  .replace(/\bsde\b/g, "software engineer").replace(/\bml\b/g, "machine learning").replace(/[^a-z0-9+#]+/g, " ").trim()
const INDIA = /\b(india|bengaluru|mumbai|hyderabad|pune|chennai|delhi|gurugram|noida|kolkata|ahmedabad|kochi)\b/

/** Same idea as the jobs page search: every role word in the title, or the role is one of the job's skills. */
function matchesRole(job, role, names) {
  const q = clean(role)
  if (!q) return true
  const title = clean(job.title)
  if (title.includes(q)) return true
  const words = q.split(" ").filter(w => w.length > 1 && !["the", "for", "and", "of", "in", "junior", "senior"].includes(w))
  if (words.length && words.every(w => title.split(" ").includes(w))) return true
  return [...(job.required || []), ...(job.preferred || [])].some(id => clean(names[id]) === q)
}

function matchesLocation(job, locations) {
  if (!locations?.length) return true
  const place = clean(job.location)
  return locations.some(raw => {
    const want = clean(raw)
    if (!want) return true
    if (want === "india") return INDIA.test(place)
    return place.includes(want)
  })
}

function buildDigest({ alert, jobs, names = {}, applications = [], now = Date.now() }) {
  const seen = new Set(alert.seenUrls || [])
  const candidates = jobs.filter(j => !seen.has(j.url) && matchesRole(j, alert.role, names) && matchesLocation(j, alert.locations))
  const scored = scoreJobs(candidates, { skills: alert.skills || [], text: alert.profileText, level: alert.level }, names)
    .filter(r => r.score >= alert.minScore)
    .sort((a, b) => b.score - a.score || b.job.date - a.job.date)

  const reminders = []
  if (alert.includeReminders) {
    const today = Math.floor(now / DAY)
    for (const app of applications) {
      const day = d => Math.floor(new Date(d).getTime() / DAY) - today
      if (app.status === "saved" && app.deadline && day(app.deadline) <= 3)
        reminders.push({ kind: "Deadline", days: day(app.deadline), app })
      if (["applied", "interview"].includes(app.status) && app.followUp && day(app.followUp) <= 0)
        reminders.push({ kind: "Follow up", days: day(app.followUp), app })
    }
    reminders.sort((a, b) => a.days - b.days)
  }
  return { matches: scored.slice(0, MAX_JOBS), total: scored.length, reminders }
}

const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c])
const when = days => days === 0 ? "today" : days === 1 ? "tomorrow" : days > 1 ? `in ${days} days` : `${-days} day${days === -1 ? "" : "s"} overdue`

function renderEmail({ username, digest, names = {}, appUrl, unsubscribeUrl, alert }) {
  const { matches, total, reminders } = digest
  const subject = matches.length
    ? `${matches.length} new ${alert.role ? alert.role + " " : ""}opening${matches.length === 1 ? "" : "s"} that fit your profile`
    : `${reminders.length} application reminder${reminders.length === 1 ? "" : "s"}`
  const skillList = ids => ids.map(id => names[id] || id).join(", ")

  const text = [
    `Hi ${username || "there"},`, "",
    ...(matches.length ? [`New openings matching ${alert.role || "your profile"}:`, ...matches.map(m =>
      `- ${m.job.title} at ${m.job.company} (${m.job.location}) · ${m.band}` +
      (m.missingRequired.length ? ` · missing: ${skillList(m.missingRequired)}` : "") + `\n  ${m.job.url}`)] : []),
    ...(total > matches.length ? [`…and ${total - matches.length} more on GetTheJob.`] : []),
    ...(reminders.length ? ["", "From your tracker:", ...reminders.map(r => `- ${r.kind} ${when(r.days)}: ${r.app.title}${r.app.company ? " at " + r.app.company : ""}`)] : []),
    "", `Open GetTheJob: ${appUrl}/?jobs=1`,
    "Scores compare listed skills with your profile; they are not hiring probabilities.",
    `Stop these emails: ${unsubscribeUrl}`,
  ].join("\n")

  const row = m => `<tr><td style="padding:12px 0;border-bottom:1px solid #e2e5df">
    <div style="font-size:13px;color:#515e55">${escapeHtml(m.job.company)} · ${escapeHtml(m.job.location)}</div>
    <a href="${escapeHtml(m.job.url)}" style="font-size:17px;color:#0c493b">${escapeHtml(m.job.title)}</a>
    <div style="font-size:13px;margin-top:4px"><b style="color:#0c493b">${escapeHtml(m.band)}</b>${m.missingRequired.length ? ` · <span style="color:#7a3b1d">Missing: ${escapeHtml(skillList(m.missingRequired))}</span>` : ""}</div>
  </td></tr>`
  const html = `<div style="font-family:Arial,sans-serif;color:#232d27;max-width:600px;margin:auto;background:#fff;padding:24px">
  <div style="font:italic bold 22px Georgia,serif;color:#0c493b;border-bottom:2px solid #0c493b;padding-bottom:10px">GetTheJob</div>
  <p>Hi ${escapeHtml(username || "there")},</p>
  ${matches.length ? `<h2 style="font:20px Georgia,serif;color:#0c493b">New openings that fit your profile</h2>
  <table style="width:100%;border-collapse:collapse">${matches.map(row).join("")}</table>
  ${total > matches.length ? `<p style="font-size:14px">…and ${total - matches.length} more. <a href="${escapeHtml(appUrl)}/?jobs=1" style="color:#0c493b">See all on GetTheJob</a></p>` : ""}` : ""}
  ${reminders.length ? `<h2 style="font:20px Georgia,serif;color:#0c493b">From your tracker</h2><ul style="padding-left:18px">${reminders.map(r =>
    `<li style="margin:6px 0"><b style="color:${r.days < 0 ? "#9b2c1d" : "#232d27"}">${r.kind} ${when(r.days)}</b> · ${escapeHtml(r.app.title)}${r.app.company ? " at " + escapeHtml(r.app.company) : ""}</li>`).join("")}</ul>
  <p><a href="${escapeHtml(appUrl)}/tracker" style="color:#0c493b">Open tracker</a></p>` : ""}
  <p style="font-size:12px;color:#515e55;border-top:1px solid #e2e5df;padding-top:12px;margin-top:24px">You get this because you turned on job alerts in GetTheJob. Scores compare listed skills with your profile; they are not hiring probabilities.<br><a href="${escapeHtml(unsubscribeUrl)}" style="color:#515e55">Turn off these emails</a></p>
</div>`
  return { subject, text, html }
}

module.exports = { buildDigest, renderEmail, matchesRole, matchesLocation }
