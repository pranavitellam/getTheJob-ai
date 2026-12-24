import { useDeferredValue, useMemo, useState } from "react"
import { candidateSkills, prepare, countMatches, greedyPath, exactBudget, greedyBudget, subsetOf, GOOD_FIT } from "./simulate.js"

const list = (ids, names) => ids.map(id => names[id] || id).join(" + ")

export default function Simulator({ ranked, names, defaultHours, scoped }) {
  const [chosen, setChosen] = useState([])
  const [hours, setHours] = useState({})
  const [budget, setBudget] = useState(80)
  const deferredBudget = useDeferredValue(budget)

  const candidates = useMemo(() => candidateSkills(ranked), [ranked])
  const prepared = useMemo(() => prepare(ranked, candidates), [ranked, candidates])
  const hoursFor = useMemo(() => Object.fromEntries(candidates.map(id => [id, hours[id] ?? defaultHours[id] ?? 30])), [candidates, hours, defaultHours])
  const path = useMemo(() => greedyPath(prepared, 4), [prepared])
  const current = path[0]?.count ?? 0
  const picked = useMemo(() => chosen.filter(id => candidates.includes(id)), [chosen, candidates])
  const withPicked = useMemo(() => countMatches(prepared, subsetOf(prepared, picked)), [prepared, picked])
  const plan = useMemo(() => {
    const limit = Number(deferredBudget) || 0
    return { exact: exactBudget(prepared, hoursFor, limit), greedy: greedyBudget(prepared, hoursFor, limit) }
  }, [prepared, hoursFor, deferredBudget])

  if (!ranked.length) return null
  if (!candidates.length) return <div className="simulator"><h3>What-if simulator</h3><p>Your profile already covers the skills these openings list.</p></div>

  const pickedHours = picked.reduce((sum, id) => sum + hoursFor[id], 0)
  return <div className="simulator">
    <h3>What-if simulator</h3>
    {!scoped && <p className="simulator__hint">Enter a role above to focus this on one field. Right now it counts every opening.</p>}
    <p>Openings in this search that reach <strong>Good match</strong> or better (score {GOOD_FIT}+), if you add skills.</p>

    <table>
      <thead><tr><th>Profile</th><th>Good matches</th></tr></thead>
      <tbody>{path.map(step => <tr key={step.added || "current"}>
        <td>{step.added ? "+ " + list(step.skills, names) : "Current profile"}</td>
        <td>{step.count} <small>{step.added ? `(+${step.count - current})` : ""}</small></td>
      </tr>)}</tbody>
    </table>
    {path.length === 1 && <p>No single skill moves an opening into Good match yet. Try choosing skills below.</p>}

    <h4>Try your own combination</h4>
    <ul className="simulator__skills">
      {candidates.map(id => <li key={id}>
        <label><input type="checkbox" checked={picked.includes(id)} onChange={e => setChosen(e.target.checked ? [...chosen, id] : chosen.filter(x => x !== id))} /> {names[id] || id}</label>
        <label className="hours"><input type="number" min="0" max="500" aria-label={"Hours to learn " + (names[id] || id)} value={hoursFor[id]}
          onChange={e => setHours({ ...hours, [id]: Math.max(0, Number(e.target.value) || 0) })} /> h</label>
      </li>)}
    </ul>
    {picked.length > 0 && <p className="simulator__result">{list(picked, names)}: <strong>{withPicked}</strong> good matches ({withPicked - current >= 0 ? "+" : ""}{withPicked - current}) · about {pickedHours} hours</p>}

    <h4>Best plan for my time</h4>
    <label className="simulator__budget">Hours I can spend
      <input type="number" min="0" max="1000" step="10" value={budget} onChange={e => setBudget(e.target.value)} />
    </label>
    {plan.exact.skills.length ? <>
      <p className="simulator__result"><strong>{list(plan.exact.skills, names)}</strong> · {plan.exact.hours} h → {plan.exact.count} good matches (+{plan.exact.count - current})</p>
      {plan.greedy.count < plan.exact.count && <p><small>A skill-by-skill pick would choose {list(plan.greedy.skills, names) || "nothing"} and reach only {plan.greedy.count}. Some openings need two skills together.</small></p>}
    </> : <p>No combination within {deferredBudget || 0} hours adds a good match. Try more hours.</p>}
    <p><small>Hours are rough defaults; change them to your own estimates. Counts are illustrative, not hiring odds.</small></p>
  </div>
}
