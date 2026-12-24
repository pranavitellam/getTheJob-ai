const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const vm = require("node:vm")
const path = require("node:path")

// Runs the real controller with an in-memory stand-in for MongoDB.
function loadController(store, plans = []) {
  const matches = (doc, query) => Object.entries(query).every(([k, v]) => String(doc[k]) === String(v))
  const applicationModel = {
    find: query => ({ sort: () => store.filter(d => matches(d, query)) }),
    findOne: async query => {
      const doc = store.find(d => matches(d, query))
      return doc && Object.assign(doc, { save: async () => doc })
    },
    create: async data => {
      if (data.jobUrl && store.some(d => d.user === data.user && d.jobUrl === data.jobUrl)) throw Object.assign(new Error("dup"), { code: 11000 })
      const doc = { _id: "app" + (store.length + 1), ...data }
      store.push(doc)
      return doc
    },
    deleteOne: async query => {
      const i = store.findIndex(d => matches(d, query))
      if (i >= 0) store.splice(i, 1)
      return { deletedCount: i >= 0 ? 1 : 0 }
    },
  }
  const interviewReportModel = { findOne: query => ({ select: async () => plans.find(p => matches(p, query)) }) }
  const module = { exports: {} }
  const file = path.join(__dirname, "../src/controllers/tracker.controller.js")
  vm.runInNewContext(fs.readFileSync(file, "utf8"), {
    module, exports: module.exports, Date,
    require: name => ({ "../models/application.model": applicationModel, "../models/interviewReport.model": interviewReportModel })[name],
  }, { filename: file })
  return module.exports
}

function response() {
  return { code: 200, status(c) { this.code = c; return this }, json(b) { this.body = b }, end() {} }
}

test("create keeps only allowed fields and blocks duplicates", async () => {
  const store = []
  const tracker = loadController(store)
  const res = response()
  await tracker.createController({ user: { id: "u1" }, body: { title: "SDE Intern", jobUrl: "https://example.org/1", user: "attacker", history: [{ status: "offer" }] } }, res)
  assert.equal(res.code, 201)
  assert.equal(store[0].user, "u1")
  assert.equal(store[0].history.map(h => h.status).join(), "saved")
  await tracker.createController({ user: { id: "u1" }, body: { title: "SDE Intern", jobUrl: "https://example.org/1" } }, res)
  assert.equal(res.code, 409)
  await tracker.createController({ user: { id: "u1" }, body: { title: "X", status: "hired" } }, res)
  assert.equal(res.code, 400)
})

test("moving to applied records the date and a follow-up a week later", () => {
  const { applyStatus } = loadController([])
  const app = { status: "saved", history: [{ status: "saved" }] }
  const now = Date.UTC(2026, 11, 24)
  applyStatus(app, "applied", now)
  assert.equal(app.appliedAt.getTime(), now)
  assert.equal(app.followUp.getTime(), now + 7 * 86400000)
  applyStatus(app, "applied", now + 5)
  assert.equal(app.history.length, 2, "same status is not logged twice")
  applyStatus(app, "interview", now + 10)
  assert.equal(app.appliedAt.getTime(), now, "applied date is kept")
})

test("users can only see, change or delete their own applications", async () => {
  const store = [{ _id: "a1", user: "owner", title: "ML Engineer", status: "saved", history: [{ status: "saved" }] }]
  const tracker = loadController(store, [{ _id: "p1", user: "owner" }])
  const res = response()
  await tracker.updateController({ user: { id: "other" }, params: { id: "a1" }, body: { status: "offer" } }, res)
  assert.equal(res.code, 404)
  await tracker.deleteController({ user: { id: "other" }, params: { id: "a1" } }, res)
  assert.equal(res.code, 404)
  assert.equal(store.length, 1)
  await tracker.listController({ user: { id: "other" } }, res)
  assert.equal(res.body.applications.length, 0)

  // Linking someone else's interview plan is refused
  const ok = response()
  await tracker.updateController({ user: { id: "other" }, params: { id: "a1" }, body: { interviewReport: "p1" } }, ok)
  assert.equal(ok.code, 404)
  const own = response()
  await tracker.updateController({ user: { id: "owner" }, params: { id: "a1" }, body: { interviewReport: "p1", status: "interview", notes: "Round 1 on Monday" } }, own)
  assert.equal(own.code, 200)
  assert.equal(store[0].status, "interview")
  assert.equal(store[0].notes, "Round 1 on Monday")
  await tracker.deleteController({ user: { id: "owner" }, params: { id: "a1" } }, response())
  assert.equal(store.length, 0)
})
