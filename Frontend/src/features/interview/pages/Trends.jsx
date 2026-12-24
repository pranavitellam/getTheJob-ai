import {useState,useEffect} from "react"
import api from "../../../api"
import {timeline} from "./timeline.mjs"
import "./trends.css"

export default function Trends({feed}){
 const [days,setDays]=useState(null)
 const [region,regionSet]=useState("india")
 const [range,setRange]=useState(7)
 const [metric,setMetric]=useState("listings")
 const [skill,setSkill]=useState("")
 const [retry,setRetry]=useState(0)
 const [failed,setFailed]=useState(false)
 useEffect(()=>{
   const ctrl=new AbortController()
   setFailed(false)
   api.get("/api/interview/jobs?history=1",{signal:ctrl.signal}).then(({data})=>{
     if(!Array.isArray(data.days))throw Error()
     if(!ctrl.signal.aborted)setDays(data.days)
   }).catch(()=>{if(!ctrl.signal.aborted)setFailed(true)})
   return ()=>ctrl.abort()
 },[feed,retry])
 useEffect(()=>{
   if(days?.length!==0||failed)return
   const timer=setTimeout(()=>setRetry(n=>n+1),30000)
   return ()=>clearTimeout(timer)
 },[days,failed])
 const reload=<button onClick={()=>setRetry(retry+1)}>Refresh history</button>
 if(failed)return <p role="alert">History unavailable. {reload}</p>
 if(!days?.length)return <p role="status">{days?"Waiting for the first completed daily refresh.":"Loading market history..."} {reload}</p>
 const skills=[...new Set([...days].reverse().flatMap(d=>d.groups[region].skills.map(([s])=>s)))]
 const selected=skills.includes(skill)?skill:skills[0]
 const points=timeline(days,region,range,metric,selected)
 const observed=points.filter(p=>p.value!=null)
 const last=observed.at(-1),first=observed[0]
 const peak=Math.max(1,...observed.map(p=>p.value))
 const format=v=>metric==="share"?v.toFixed(1)+"%":v.toLocaleString()
 const diff=last?last.value-first.value:0
 return <section className="trend">
   <h3>Market trends</h3>
   <p>Daily snapshots of all roles on tracked boards. Dates use UTC. Search filters above do not apply.</p>
   <div className="filters">
     <label>Market<select value={region} onChange={e=>regionSet(e.target.value)}><option value="india">India</option><option value="world">Worldwide</option><option value="remote">Remote worldwide</option></select></label>
     <label>Measure<select value={metric} onChange={e=>setMetric(e.target.value)}><option value="listings">Indexed listings</option><option value="firstSeen">First seen that day</option><option value="share">Skill demand</option></select></label>
     {metric==="share"&&<label>Skill<select value={selected||""} onChange={e=>setSkill(e.target.value)}>{skills.map(s=><option key={s}>{s}</option>)}</select></label>}
     <label>Period<select value={range} onChange={e=>setRange(+e.target.value)}>{[7,30,90].map(n=><option value={n} key={n}>{n} days</option>)}</select></label>
   </div>
   {last?<><div className="trendValue">{format(last.value)}</div>
     <p>{last.date} &middot; {last.day.count} of {last.day.total} boards responded globally &middot; {observed.length} measured {observed.length===1?'day':'days'}</p>
     {metric==="share"&&<p>{selected} appeared in {new Map(last.row.skills).get(selected)||0} of {last.row.sample} descriptions with tracked skills. Optional mentions count.</p>}
     {metric==="firstSeen"&&<p>First seen by GetTheJob. The initial import and new boards can include older listings.</p>}
     <div className="trendBars" aria-hidden="true">{points.map(p=><div key={p.date} title={p.date+" / "+(p.value==null?"No data":format(p.value))}><i style={{height:p.value==null?0:100*p.value/peak+"%",minHeight:p.value==null?0:2}}/></div>)}</div>
     <div className="trendDates"><small>{points[0].date}</small><small>{points.at(-1).date}</small></div>
     <p>{observed.length===1?"First observation in this period. Changes appear after a second measured day.":(diff>0?"+":"")+(metric==="share"?diff.toFixed(1)+" percentage points":format(diff))+" since "+first.date+"."} Blank columns indicate missing data. Changes in board coverage can affect totals.</p>
     <details><summary>Daily figures</summary>
       <table><thead><tr><th>Date</th><th>Value</th><th>Boards</th></tr></thead><tbody>{[...points].reverse().map(p=><tr key={p.date}><td>{p.date}</td><td>{p.value==null?"No data":format(p.value)}</td><td>{p.day?p.day.count+"/"+p.day.total:"-"}</td></tr>)}</tbody></table>
     </details></>:<p>No measured days for this selection.</p>}
   <p>{reload}</p>
 </section>
}
