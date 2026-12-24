import { useEffect, useState } from "react"
import api from "../../api"
import "./alerts.css"

const BAND = { 50: "Good match or better", 70: "Strong match only" }
const splitPlaces = text => text.split(/[,;]/).map(s => s.trim()).filter(Boolean).slice(0, 5)

// Opt-in daily email of new openings that fit the profile, plus tracker reminders.
export default function AlertsPanel({ profile, profileText, level, search }) {
  const [state, setState] = useState(null)        // { alert, email, emailReady }
  const [form, setForm] = useState(null)
  const [preview, setPreview] = useState(null)
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const skills = [...profile.skills.keys()]

  useEffect(() => {
    api.get("/api/alerts").then(({ data }) => setState(data)).catch(() => setState({ error: true }))
  }, [])
  const on = state?.alert?.enabled
  useEffect(() => {
    if (!on) return
    api.get("/api/alerts/preview").then(({ data }) => setPreview(data)).catch(() => setPreview(null))
  }, [on, state])

  const startForm = () => setForm({
    role: search.role || state?.alert?.role || "",
    places: search.place || (state?.alert?.locations || []).join(", "),
    minScore: state?.alert?.minScore || 50,
    includeReminders: state?.alert?.includeReminders ?? true,
    consent: !!on,
  })

  const save = async e => {
    e.preventDefault()
    setBusy(true); setMessage("")
    try {
      const { data } = await api.put("/api/alerts", {
        role: form.role, locations: splitPlaces(form.places), minScore: form.minScore, includeReminders: form.includeReminders,
        level, skills, profileText: profileText.slice(0, 4000), consent: form.consent,
      })
      setState({ ...state, alert: data.alert })
      setForm(null)
      setMessage(state.emailReady ? "Saved. Your next email arrives tomorrow morning if anything new matches." : "Saved.")
    } catch (err) { setMessage(err.response?.data?.message || "Couldn’t save alerts.") }
    setBusy(false)
  }
  const turnOff = async () => {
    setBusy(true)
    try { const { data } = await api.delete("/api/alerts"); setState({ ...state, alert: data.alert }); setPreview(null); setMessage("Alerts turned off.") }
    catch { setMessage("Couldn’t turn off alerts. Try again.") }
    setBusy(false)
  }
  const sendTest = async () => {
    setBusy(true); setMessage("")
    try { const { data } = await api.post("/api/alerts/test"); setMessage("Test email sent to " + data.to + ".") }
    catch (err) { setMessage(err.response?.data?.message || "Couldn’t send a test email.") }
    setBusy(false)
  }

  if (!state || state.error) return null
  const alert = state.alert

  return <section className="alerts-panel" aria-labelledby="alerts-title">
    <div className="alerts-panel__head">
      <h3 id="alerts-title">Daily job alerts</h3>
      <span className={on ? "pill pill--on" : "pill"}>{on ? "On" : "Off"}</span>
    </div>

    {!skills.length && <p>Add your résumé above first. Alerts use your skills to pick openings.</p>}

    {skills.length > 0 && !form && on && <>
      <p>Every morning, new openings for <strong>{alert.role || "any role"}</strong>
        {alert.locations?.length ? <> in <strong>{alert.locations.join(", ")}</strong></> : null} that are a <strong>{BAND[alert.minScore].toLowerCase()}</strong>
        {alert.includeReminders ? ", plus deadlines and follow-ups from your tracker" : ""}. Sent to {state.email}.</p>
      {preview && <p className="alerts-panel__preview">Right now {preview.total} opening{preview.total === 1 ? "" : "s"} would be included
        {preview.matches.length > 0 && <> · top: {preview.matches.slice(0, 3).map(m => `${m.title} (${m.company})`).join("; ")}</>}.</p>}
      {alert.lastSentAt && <p><small>Last email: {new Date(alert.lastSentAt).toLocaleString()}</small></p>}
      <div className="alerts-panel__actions">
        <button type="button" onClick={startForm}>Change</button>
        {state.emailReady && <button type="button" disabled={busy} onClick={sendTest}>Send me a test email</button>}
        <button type="button" disabled={busy} onClick={turnOff}>Turn off</button>
      </div>
    </>}

    {skills.length > 0 && !form && !on && <>
      <p>Get one email a day with new openings that fit your profile. Each opening is sent once.</p>
      <button type="button" className="primary" onClick={startForm}>Set up alerts</button>
    </>}

    {form && <form className="alerts-panel__form" onSubmit={save}>
      <label>Role<input value={form.role} maxLength={100} placeholder="e.g. Robotics engineer" onChange={e => setForm({ ...form, role: e.target.value })} /></label>
      <label>Locations <small>(up to 5, separated by commas)</small>
        <input value={form.places} placeholder="Bengaluru, Hyderabad, Remote" onChange={e => setForm({ ...form, places: e.target.value })} /></label>
      <label>Include openings that are
        <select value={form.minScore} onChange={e => setForm({ ...form, minScore: Number(e.target.value) })}>
          <option value={50}>{BAND[50]}</option><option value={70}>{BAND[70]}</option>
        </select>
      </label>
      <label className="check"><input type="checkbox" checked={form.includeReminders} onChange={e => setForm({ ...form, includeReminders: e.target.checked })} /> Add deadline and follow-up reminders from my tracker</label>
      {!on && <label className="check"><input type="checkbox" required checked={form.consent} onChange={e => setForm({ ...form, consent: e.target.checked })} /> Send a daily email to {state.email}. I can turn it off any time.</label>}
      <p><small>Your skills and the first part of your résumé text are saved with the alert so matching can run each morning.</small></p>
      <div className="alerts-panel__actions">
        <button type="submit" className="primary" disabled={busy}>{on ? "Save changes" : "Turn on daily alerts"}</button>
        <button type="button" onClick={() => setForm(null)}>Cancel</button>
      </div>
    </form>}

    {!state.emailReady && (on || form) && <p className="alerts-panel__note">Email sending isn’t set up on the server yet, so settings are saved but no emails go out.</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
