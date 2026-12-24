const test = require("node:test")
const assert = require("node:assert/strict")
const path = require("node:path")
const Module = require("node:module")
const { scoreJobs } = require("../src/intelligence/score")
const { buildDigest, renderEmail } = require("../src/services/digest")

const job = (n, title, required, extra = {}) => ({
  title, company: "Co" + n, location: "Bengaluru", url: "https://example.org/" + n, date: n,
  required, preferred: [], level: "entry", years: null, summary: title + " " + required.join(" "), ...extra,
})
const jobs = [
  job(1, "Robotics Software Engineer", ["python", "ros", "cpp"]),
  job(2, "Computer Vision Engineer", ["python", "opencv"], { preferred: ["pytorch"] }),
  job(3, "Senior Robotics Engineer", ["python", "ros"], { level: "senior" }),
  job(4, "Robotics Intern", ["python", "ros"], { location: "Remote", level: "intern" }),
  job(5, "Data Analyst", ["sql", "excel"], { location: "Pune" }),
]
const names = { python: "Python", ros: "ROS / ROS 2", cpp: "C++", opencv: "OpenCV", pytorch: "PyTorch", sql: "SQL", excel: "Excel" }

test("server scores equal the jobs page scores", async () => {
  const frontend = path.join(__dirname, "../../Frontend/src/features/intelligence/match.js")
  const { rankJobs } = await import(frontend)
  const skills = ["python", "ros", "opencv"], text = "TurtleBot project with ROS and Python. OpenCV lane detection."
  for (const level of ["fresher", "junior", "experienced"]) {
    const browser = rankJobs(jobs, { skills: new Map(skills.map(s => [s, ""])) }, { text, level, names })
    const server = scoreJobs(jobs, { skills, text, level }, names)
    for (const s of server) assert.equal(s.score, browser.find(b => b.url === s.job.url).match.score, s.job.title + " " + level)
  }
})

test("digest: only new, matching openings above the chosen match level", () => {
  const alert = { role: "robotics", locations: ["Bengaluru", "Remote"], level: "fresher", minScore: 50,
    skills: ["python", "ros"], profileText: "ROS and Python", seenUrls: ["https://example.org/4"], includeReminders: false }
  const digest = buildDigest({ alert, jobs, names })
  const urls = digest.matches.map(m => m.job.url)
  assert.ok(urls.includes("https://example.org/1"), "robotics role in Bengaluru")
  assert.ok(!urls.includes("https://example.org/3"), "senior role stays below the cut-off for a fresher")
  assert.ok(!urls.includes("https://example.org/4"), "already emailed")
  assert.ok(!urls.includes("https://example.org/5"), "different role and city")
  assert.deepEqual(digest.matches.find(m => m.job.url.endsWith("/1")).missingRequired, ["cpp"])
  const strict = buildDigest({ alert: { ...alert, minScore: 70 }, jobs, names })
  assert.ok(strict.matches.every(m => m.score >= 70))
})

test("digest: tracker reminders for close deadlines and due follow-ups", () => {
  const now = Date.UTC(2026, 11, 24, 6)
  const at = days => new Date(Date.UTC(2026, 11, 24 + days, 12))
  const applications = [
    { title: "A", status: "saved", deadline: at(2) },
    { title: "B", status: "saved", deadline: at(9) },
    { title: "C", status: "applied", followUp: at(-1) },
    { title: "D", status: "rejected", followUp: at(-1) },
  ]
  const digest = buildDigest({ alert: { role: "nothing-matches", minScore: 50, skills: [], includeReminders: true }, jobs, names, applications, now })
  assert.deepEqual(digest.reminders.map(r => [r.app.title, r.kind, r.days]), [["C", "Follow up", -1], ["A", "Deadline", 2]])
})

test("email escapes job text and always has an unsubscribe link", () => {
  const evil = job(9, "<script>alert(1)</script> Engineer", ["python"])
  const digest = { matches: [{ job: evil, band: "Good match", score: 60, missingRequired: [] }], total: 1, reminders: [] }
  const email = renderEmail({ username: "Asha", digest, names, appUrl: "https://app.example", unsubscribeUrl: "https://app.example/api/alerts/unsubscribe?token=x", alert: { role: "Engineer" } })
  assert.ok(!email.html.includes("<script>"))
  assert.ok(email.html.includes("&lt;script&gt;"))
  assert.ok(email.html.includes("/api/alerts/unsubscribe?token=x") && email.text.includes("/api/alerts/unsubscribe?token=x"))
  assert.match(email.subject, /1 new Engineer opening that fit/)
})

// Controller with database, mailer and job feed replaced by stand-ins.
function loadController({ alerts = [], users = [], env = {} }) {
  const sent = []
  const stubs = {
    "../models/alert.model": {
      find: async q => alerts.filter(a => a.enabled === q.enabled),
      updateOne: async (q, u) => {
        const a = alerts.find(x => x.unsubscribeToken === q.unsubscribeToken)
        if (a) Object.assign(a, u.$set)
        return { matchedCount: a ? 1 : 0 }
      },
    },
    "../models/user.model": { findById: async id => users.find(u => u._id === id) },
    "../models/application.model": { find: async () => [] },
    "../services/mailer": { ready: () => true, send: async m => { sent.push(m) } },
    "../routes/jobs": { getFeed: async () => ({ jobs }) },
  }
  const original = Module._load
  Module._load = (request, parent, ...rest) => stubs[request] || original(request, parent, ...rest)
  const file = require.resolve("../src/controllers/alerts.controller")
  delete require.cache[file]
  const saved = { ...process.env }
  Object.assign(process.env, { CLIENT_URL: "https://app.example", ...env })
  try { return { controller: require(file), sent, restore: () => { process.env = saved } } }
  finally { Module._load = original }
}
const response = () => ({ code: 200, status(c) { this.code = c; return this }, json(b) { this.body = b }, type() { return this }, send(b) { this.body = b }, end() {} })

test("daily run needs the secret, sends once per day and remembers what was sent", async () => {
  const alert = { user: "u1", enabled: true, role: "robotics", locations: [], level: "fresher", minScore: 50, skills: ["python", "ros"],
    profileText: "", seenUrls: [], includeReminders: false, unsubscribeToken: "a".repeat(48), save: async () => {} }
  const { controller, sent, restore } = loadController({ alerts: [alert], users: [{ _id: "u1", email: "u1@example.org", username: "u1" }], env: { CRON_SECRET: "s3cret" } })
  try {
    const denied = response()
    await controller.runController({ get: () => "Bearer wrong" }, denied)
    assert.equal(denied.code, 401)
    assert.equal(sent.length, 0)

    const ok = response()
    await controller.runController({ get: () => "Bearer s3cret" }, ok)
    assert.equal(ok.body.sent, 1)
    assert.equal(sent[0].to, "u1@example.org")
    assert.ok(alert.seenUrls.includes("https://example.org/1"))

    const again = response()
    await controller.runController({ get: () => "Bearer s3cret" }, again)
    assert.equal(again.body.checked, 0, "second run on the same day sends nothing")
    assert.equal(sent.length, 1)
  } finally { restore() }
})

test("unsubscribe link turns alerts off; bad tokens are refused", async () => {
  const alert = { enabled: true, unsubscribeToken: "b".repeat(48) }
  const { controller, restore } = loadController({ alerts: [alert] })
  try {
    const bad = response()
    await controller.unsubscribeController({ query: { token: "x" }, method: "GET" }, bad)
    assert.equal(bad.code, 404)
    assert.equal(alert.enabled, true)
    const good = response()
    await controller.unsubscribeController({ query: { token: "b".repeat(48) }, method: "GET" }, good)
    assert.equal(good.code, 200)
    assert.equal(alert.enabled, false)
  } finally { restore() }
})

test("settings are cleaned before saving", () => {
  const { controller, restore } = loadController({})
  try {
    const s = controller.settingsFrom({ skills: ["python", "not-a-skill"], minScore: 99, level: "boss", locations: ["A", "B", "C", "D", "E", "F"], profileText: "x".repeat(9000) })
    assert.equal(s.skills.join(), "python")
    assert.equal(s.minScore, 50)
    assert.equal(s.level, "fresher")
    assert.equal(s.locations.length, 5)
    assert.equal(s.profileText.length, 4000)
  } finally { restore() }
})
