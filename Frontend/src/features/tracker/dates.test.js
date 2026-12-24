import test from "node:test"
import assert from "node:assert/strict"
import { daysUntil, describe, reminders } from "./dates.js"

const today = new Date(2026, 11, 24, 15, 0)
const on = day => new Date(2026, 11, day, 9, 0).toISOString()

test("days are counted by calendar date, not hours", () => {
  assert.equal(daysUntil(on(24), today), 0)
  assert.equal(daysUntil(on(25), today), 1)
  assert.equal(daysUntil(on(21), today), -3)
  assert.equal(describe(-3), "3 days overdue")
})

test("reminders: upcoming deadlines for saved jobs and due follow-ups only", () => {
  const list = reminders([
    { _id: 1, status: "saved", deadline: on(27) },        // deadline in 3 days
    { _id: 2, status: "saved", deadline: on(31) + "" },   // 7 days: still inside the window
    { _id: 3, status: "applied", deadline: on(25) },      // already applied: deadline no longer matters
    { _id: 4, status: "applied", followUp: on(23) },      // overdue follow-up
    { _id: 5, status: "interview", followUp: on(30) },    // not due yet
    { _id: 6, status: "rejected", followUp: on(20) },     // closed
  ], today)
  assert.deepEqual(list.map(r => [r.app._id, r.kind, r.days]), [[4, "Follow up", -1], [1, "Deadline", 3], [2, "Deadline", 7]])
})
