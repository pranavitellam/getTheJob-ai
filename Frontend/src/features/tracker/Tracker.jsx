import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import api from "../../api"
import { listApplications, createApplication, updateApplication, deleteApplication } from "./tracker.api"
import { reminders, daysUntil, describe, toInput } from "./dates"
import "./tracker.css"

const STAGES = [
  { id: "saved", label: "Saved" },
  { id: "applied", label: "Applied" },
  { id: "interview", label: "Interview" },
  { id: "offer", label: "Offer" },
]
const CLOSED = ["rejected", "withdrawn"]
const STATUS_LABEL = { saved: "Saved", applied: "Applied", interview: "Interview", offer: "Offer", rejected: "Rejected", withdrawn: "Withdrawn" }
const NEXT = { saved: "applied", applied: "interview", interview: "offer" }
// Dates are stored at midday UTC so they show as the same calendar day in every time zone.
const fromInput = value => value ? value + "T12:00:00Z" : ""

export default function Tracker() {
  const [apps, setApps] = useState(null)
  const [plans, setPlans] = useState([])
  const [error, setError] = useState("")
  const [openId, setOpenId] = useState(null)
  const [showClosed, setShowClosed] = useState(false)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState({ title: "", company: "", jobUrl: "" })

  useEffect(() => {
    listApplications().then(setApps).catch(() => setError("Couldn’t load your applications. Refresh to try again."))
    api.get("/api/interview").then(({ data }) => setPlans(data.interviewReports || [])).catch(() => {})
  }, [])

  const due = useMemo(() => reminders(apps || []), [apps])
  const versions = useMemo(() => [...new Set((apps || []).map(a => a.resumeVersion).filter(Boolean))], [apps])

  const replace = updated => setApps(list => list.map(a => a._id === updated._id ? updated : a))
  const save = async (id, changes) => {
    setError("")
    try { replace(await updateApplication(id, changes)); return true }
    catch (e) { setError(e.response?.data?.message || "Couldn’t save that change."); return false }
  }
  const remove = async id => {
    try { await deleteApplication(id); setApps(list => list.filter(a => a._id !== id)); setOpenId(null) }
    catch { setError("Couldn’t delete that application.") }
  }
  const add = async e => {
    e.preventDefault()
    if (!draft.title.trim()) return
    if (draft.jobUrl && !/^https:\/\//.test(draft.jobUrl)) return setError("Job link must start with https://")
    try {
      const created = await createApplication({ ...draft, jobUrl: draft.jobUrl.trim() || undefined })
      setApps(list => [created, ...list])
      setDraft({ title: "", company: "", jobUrl: "" })
      setAdding(false)
      setError("")
    } catch (e) { setError(e.response?.data?.message || "Couldn’t add that job.") }
  }

  const byStage = id => (apps || []).filter(a => a.status === id)
  const closed = (apps || []).filter(a => CLOSED.includes(a.status))
  const card = app => <Card key={app._id} app={app} open={openId === app._id} toggle={() => setOpenId(openId === app._id ? null : app._id)}
    save={changes => save(app._id, changes)} remove={() => remove(app._id)} plans={plans} versions={versions} />

  return <div className="home-page tracker">
    <header className="mast"><a className="brand" href="/">GetTheJob</a><a href="/">Interview plans</a><a href="/?jobs=1">Off-campus jobs</a></header>
    <header className="tracker__head">
      <h1>Application tracker</h1>
      <p>Save openings, track each stage, and keep deadlines and follow-ups in one place.</p>
    </header>
    {error && <p role="alert" className="tracker__error">{error}</p>}
    {!apps && !error && <p role="status">Loading your applications…</p>}
    {apps && <>
      <dl className="tracker__counts">
        {STAGES.map(s => <div key={s.id}><dt>{s.label}</dt><dd>{byStage(s.id).length}</dd></div>)}
        <div><dt>Closed</dt><dd>{closed.length}</dd></div>
      </dl>

      {due.length > 0 && <section className="tracker__due" aria-labelledby="due-title">
        <h2 id="due-title">Needs attention</h2>
        <ul>{due.map(({ app, kind, days }) => <li key={app._id + kind} className={days < 0 ? "overdue" : ""}>
          <strong>{kind} {describe(days)}</strong> · {app.title}{app.company ? " at " + app.company : ""}
          <button type="button" onClick={() => { setOpenId(app._id); document.getElementById("app-" + app._id)?.scrollIntoView({ behavior: "smooth", block: "center" }) }}>Open</button>
        </li>)}</ul>
      </section>}

      <div className="tracker__toolbar">
        {!adding && <button type="button" className="outline" onClick={() => setAdding(true)}>Add a job manually</button>}
        <a href="/?jobs=1">Find and save openings →</a>
      </div>
      {adding && <form className="tracker__add" onSubmit={add}>
        <label>Job title<input required value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} maxLength={200} /></label>
        <label>Company<input value={draft.company} onChange={e => setDraft({ ...draft, company: e.target.value })} maxLength={120} /></label>
        <label>Job link<input type="url" placeholder="https://" value={draft.jobUrl} onChange={e => setDraft({ ...draft, jobUrl: e.target.value })} /></label>
        <button type="submit">Add</button>
        <button type="button" onClick={() => setAdding(false)}>Cancel</button>
      </form>}

      {!apps.length && <p className="tracker__empty">Nothing tracked yet. Use <strong>Save to tracker</strong> on any opening in Off-campus jobs, or add a job manually.</p>}

      <div className="board">
        {STAGES.map(stage => <section key={stage.id} className="board__column" aria-labelledby={"col-" + stage.id}>
          <h2 id={"col-" + stage.id}>{stage.label} <span>{byStage(stage.id).length}</span></h2>
          {byStage(stage.id).map(card)}
        </section>)}
      </div>

      {closed.length > 0 && <section className="tracker__closed">
        <button type="button" aria-expanded={showClosed} onClick={() => setShowClosed(!showClosed)}>
          {showClosed ? "Hide" : "Show"} closed applications ({closed.length})</button>
        {showClosed && <div className="board board--closed">{closed.map(card)}</div>}
      </section>}
    </>}
  </div>
}

function Card({ app, open, toggle, save, remove, plans, versions }) {
  const deadlineDays = app.deadline && app.status === "saved" ? daysUntil(app.deadline) : null
  const followDays = app.followUp && ["applied", "interview"].includes(app.status) ? daysUntil(app.followUp) : null
  const plan = plans.find(p => p._id === app.interviewReport)

  return <article id={"app-" + app._id} className={"app-card" + (open ? " app-card--open" : "")}>
    <h3>{app.jobUrl ? <a href={app.jobUrl} target="_blank" rel="noopener noreferrer">{app.title} ↗</a> : app.title}</h3>
    <p className="app-card__meta">{[app.company, app.location].filter(Boolean).join(" · ")}</p>
    {CLOSED.includes(app.status) && <p><strong>{STATUS_LABEL[app.status]}</strong></p>}
    {app.match?.band && <p className="app-card__fit">{app.match.band} when saved</p>}
    {deadlineDays != null && <p className={deadlineDays < 0 ? "overdue" : deadlineDays <= 3 ? "soon" : ""}>Deadline {describe(deadlineDays)}</p>}
    {followDays != null && <p className={followDays < 0 ? "overdue" : followDays <= 1 ? "soon" : ""}>Follow up {describe(followDays)}</p>}
    {app.appliedAt && <p>Applied {new Date(app.appliedAt).toLocaleDateString()}</p>}
    {app.resumeVersion && <p>Résumé · {app.resumeVersion}</p>}
    {plan && <p><Link to={`/interview/${plan._id}`}>Interview plan: {plan.title} →</Link></p>}
    <div className="app-card__actions">
      {NEXT[app.status] && <button type="button" onClick={() => save({ status: NEXT[app.status] })}>Move to {STATUS_LABEL[NEXT[app.status]]}</button>}
      <button type="button" aria-expanded={open} onClick={toggle}>{open ? "Close" : "Edit"}</button>
    </div>
    {open && <EditForm key={app.updatedAt} app={app} done={toggle} save={save} remove={remove} plans={plans} versions={versions} />}
  </article>
}

// Starts from the saved values each time it opens (the key resets it after a save).
function EditForm({ app, done, save, remove, plans, versions }) {
  const [form, setForm] = useState(() => ({
    status: app.status, deadline: toInput(app.deadline), followUp: toInput(app.followUp),
    resumeVersion: app.resumeVersion || "", interviewReport: app.interviewReport || "", notes: app.notes || "",
  }))
  const [confirming, setConfirming] = useState(false)
  const submit = async e => {
    e.preventDefault()
    if (await save({ ...form, deadline: fromInput(form.deadline), followUp: fromInput(form.followUp) })) done()
  }

  return <form className="app-card__form" onSubmit={submit}>
      <label>Stage
        <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
          {Object.entries(STATUS_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label>Application deadline<input type="date" value={form.deadline} onChange={e => setForm({ ...form, deadline: e.target.value })} /></label>
      <label>Follow-up reminder<input type="date" value={form.followUp} onChange={e => setForm({ ...form, followUp: e.target.value })} /></label>
      <label>Résumé version used
        <input list="resume-versions" maxLength={80} placeholder="e.g. Robotics v2" value={form.resumeVersion} onChange={e => setForm({ ...form, resumeVersion: e.target.value })} />
      </label>
      <datalist id="resume-versions">{versions.map(v => <option key={v} value={v} />)}</datalist>
      <label>Interview plan for this company
        <select value={form.interviewReport} onChange={e => setForm({ ...form, interviewReport: e.target.value })}>
          <option value="">None</option>
          {plans.map(p => <option key={p._id} value={p._id}>{p.title || "Untitled"}</option>)}
        </select>
      </label>
      {!plans.length && <p className="hint">Create an interview plan on the home page with this job’s description, then link it here.</p>}
      <label>Notes<textarea rows={3} maxLength={4000} placeholder="Recruiter name, rounds, what to prepare…" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></label>
      <div className="app-card__actions">
        <button type="submit" className="primary">Save</button>
        {!confirming && <button type="button" onClick={() => setConfirming(true)}>Delete</button>}
        {confirming && <span>Delete this application? <button type="button" onClick={remove}>Yes, delete</button><button type="button" onClick={() => setConfirming(false)}>Keep</button></span>}
      </div>
      {app.history?.length > 1 && <p className="hint">History: {app.history.map(h => `${STATUS_LABEL[h.status]} ${new Date(h.at).toLocaleDateString()}`).join(" → ")}</p>}
    </form>
}
