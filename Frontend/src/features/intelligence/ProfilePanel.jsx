import { useEffect, useRef, useState } from "react"
import api from "../../api"
import { LEVELS } from "./match.js"

// Where the profile comes from: an interview plan, a saved plan, an uploaded PDF or pasted text.
export default function ProfilePanel({ state, setState, profile, taxonomy, names, fromReport }) {
  const [plans, setPlans] = useState([])
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")
  const [editing, setEditing] = useState(!state.text)
  const [draft, setDraft] = useState("")
  const [adding, setAdding] = useState("")
  const fileInput = useRef()

  useEffect(() => {
    if (fromReport) return
    api.get("/api/interview").then(({ data }) => setPlans(data.interviewReports || [])).catch(() => setPlans([]))
  }, [fromReport])

  const applyText = (text, source) => {
    setState({ ...state, text, source, added: [], removed: [] })
    setEditing(false)
    setError("")
  }

  const loadPlan = async id => {
    if (!id) return
    setBusy("plan")
    try {
      const { data } = await api.get(`/api/interview/report/${id}`)
      const report = data.interviewReport
      const text = [report.resume, report.selfDescription].filter(Boolean).join("\n")
      if (!text.trim()) throw Error()
      applyText(text, "Plan: " + (report.title || "Untitled"))
    } catch { setError("Couldn’t read that plan. Try another or paste your résumé.") }
    setBusy("")
  }

  const uploadPdf = async file => {
    if (!file) return
    if (!/\.pdf$/i.test(file.name) || file.size > 3 * 1024 * 1024) return setError("Choose one PDF up to 3 MB.")
    setBusy("pdf")
    const form = new FormData()
    form.append("resume", file)
    try {
      const { data } = await api.post("/api/interview/resume/text", form)
      applyText(data.text, "Résumé: " + file.name)
    } catch (e) { setError(e.response?.data?.message || "Couldn’t read that PDF.") }
    setBusy("")
  }

  const skills = [...profile.skills]
  const removeSkill = id => setState({
    ...state,
    added: state.added.filter(x => x !== id),
    removed: state.added.includes(id) ? state.removed : [...state.removed, id],
  })
  const addSkill = name => {
    const skill = taxonomy.find(s => s.name.toLowerCase() === name.trim().toLowerCase())
    if (!skill) return setError("Pick a skill from the list.")
    setError("")
    setAdding("")
    setState({ ...state, added: [...state.added, skill.id], removed: state.removed.filter(x => x !== skill.id) })
  }

  return <section className="profile-panel" aria-labelledby="profile-title">
    <div className="profile-panel__head">
      <h3 id="profile-title">Your profile</h3>
      {state.text && <p>{state.source} · saved on this device</p>}
      <label>Experience
        <select value={state.level} onChange={e => setState({ ...state, level: e.target.value })}>
          {Object.entries(LEVELS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    </div>

    {(editing || !state.text) && <div className="profile-panel__sources">
      <p>Add your résumé to rank openings by fit and see which skills unlock more of them.</p>
      <div className="profile-panel__actions">
        <button type="button" className="outline" disabled={!!busy} onClick={() => fileInput.current.click()}>
          {busy === "pdf" ? "Reading PDF…" : "Upload résumé PDF"}</button>
        <input ref={fileInput} hidden type="file" accept=".pdf,application/pdf" onChange={e => { uploadPdf(e.target.files[0]); e.target.value = "" }} />
        {plans.length > 0 && <label>or use a saved plan
          <select defaultValue="" disabled={!!busy} onChange={e => loadPlan(e.target.value)}>
            <option value="">Choose a plan</option>
            {plans.map(p => <option key={p._id} value={p._id}>{p.title || "Untitled"}</option>)}
          </select>
        </label>}
      </div>
      <label className="profile-panel__paste">or paste résumé text
        <textarea rows={4} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Projects, skills, internships…" />
      </label>
      <button type="button" disabled={!draft.trim()} onClick={() => { applyText(draft, "Pasted text"); setDraft("") }}>Use this text</button>
      {state.text && <button type="button" onClick={() => setEditing(false)}>Cancel</button>}
    </div>}

    {state.text && <>
      <p className="profile-panel__label">{skills.length} skills found. Hover a skill to see the line it came from; remove any that are wrong.</p>
      <ul className="chips">
        {skills.map(([id, evidence]) => <li key={id} title={evidence}>
          {names[id] || id}<button type="button" aria-label={"Remove " + (names[id] || id)} onClick={() => removeSkill(id)}>×</button>
        </li>)}
      </ul>
      <form className="profile-panel__add" onSubmit={e => { e.preventDefault(); addSkill(adding) }}>
        <label>Add a skill the résumé reader missed
          <input list="skill-names" value={adding} onChange={e => setAdding(e.target.value)} placeholder="e.g. Docker" />
        </label>
        <datalist id="skill-names">{taxonomy.map(s => <option key={s.id} value={s.name} />)}</datalist>
        <button type="submit" disabled={!adding.trim()}>Add</button>
      </form>
      <div className="profile-panel__actions">
        {!editing && <button type="button" onClick={() => setEditing(true)}>Change résumé</button>}
        <button type="button" onClick={() => { setState({ text: "", source: "", added: [], removed: [], level: state.level }); setEditing(true) }}>Clear profile</button>
      </div>
    </>}
    {error && <p role="alert">{error}</p>}
  </section>
}
