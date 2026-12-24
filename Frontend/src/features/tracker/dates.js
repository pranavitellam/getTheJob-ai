// Small date helpers for deadlines and follow-ups (dates only, local time).
const DAY = 86400000

export function startOfDay(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

/** Whole days from today to the date: 0 = today, -2 = two days ago. */
export function daysUntil(date, today = new Date()) {
  return Math.round((startOfDay(date) - startOfDay(today)) / DAY)
}

export function describe(days) {
  if (days === 0) return "today"
  if (days === 1) return "tomorrow"
  if (days > 1) return `in ${days} days`
  return days === -1 ? "1 day overdue" : `${-days} days overdue`
}

/** Value for <input type="date"> from a stored date. */
export const toInput = date => date ? new Date(date).toISOString().slice(0, 10) : ""

/**
 * Items that need action soon: deadlines for jobs not yet applied to,
 * and follow-ups for applications still waiting.
 */
export function reminders(applications, today = new Date(), window = 7) {
  const list = []
  for (const app of applications) {
    if (app.status === "saved" && app.deadline) {
      const days = daysUntil(app.deadline, today)
      if (days <= window) list.push({ app, kind: "Deadline", days })
    }
    if (["applied", "interview"].includes(app.status) && app.followUp) {
      const days = daysUntil(app.followUp, today)
      if (days <= 1) list.push({ app, kind: "Follow up", days })
    }
  }
  return list.sort((a, b) => a.days - b.days)
}
