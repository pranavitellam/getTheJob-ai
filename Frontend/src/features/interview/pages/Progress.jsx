import {useEffect,useState} from "react"
import api from "../../../api"
import {Tracker} from "./Career"
import "./progress.css"
const path="/api/interview/career"
const labels=["Accuracy","Reasoning","Completeness","Clarity"]
const mean=s=>s.grades.reduce((a,b)=>a+b,0)/4
const date=s=>new Date(s.date).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})
function History({sessions}){
 const [mode,filter]=useState("")
 const list=sessions.filter(s=>!mode||s.mode===mode)
 const latest=list.at(-1),prev=list.at(-2)
 return <section>
  <h2>Interview progress</h2>
  <p>Save your scores after a <a href="/?practice=1">mock interview</a>. Your last 50 saved sessions appear here.</p>
  <select aria-label="Interview type" value={mode} onChange={e=>filter(e.target.value)}>
   <option value="">All interviews</option>
   {["technical","behavioral","mixed"].map(x=><option key={x}>{x}</option>)}
  </select>
  {latest?<><h3>Latest average · {mean(latest).toFixed(2)} / 5</h3>
   <p>{prev?"Change from previous session "+(mean(latest)>mean(prev)?"+":"")+(mean(latest)-mean(prev)).toFixed(2):"Save another session to see the change."} · Questions and difficulty vary.</p>
   {labels.map((l,i)=><div className="gradeLine" key={l}><span>{l}</span><progress aria-label={l} value={latest.grades[i]} max="5"/><b>{latest.grades[i]}</b></div>)}
   <h3>Recent sessions</h3>
   <div className="scoreBars">{list.slice(-8).map((s,i)=><div key={i} title={date(s)+" · "+s.mode}>
    <small>{mean(s).toFixed(2)}</small><div style={{height:mean(s)*20}}/><small>{new Date(s.date).toLocaleDateString(undefined,{month:"numeric",day:"numeric"})}</small></div>)}</div>
   {list.slice().reverse().map((s,i)=><details key={i}><summary>{date(s)} · {s.role||"Practice"} · {s.mode} · {mean(s).toFixed(2)}/5</summary>
    <p>{labels.map((l,j)=>l+" "+s.grades[j]).join(" · ")}</p></details>)}
  </>:<p>No saved sessions in this view.</p>}
 </section>
}
export default function Progress(){
 const [data,set]=useState(null),[msg,status]=useState(""),[busy,lock]=useState(false)
 useEffect(()=>{api.get(path).then(r=>set(r.data)).catch(()=>status("Could not load progress. Refresh to retry."))},[])
 async function save(body){
  lock(true);status("Saving…")
  try{const r=await api.post(path,body);set(r.data);status("Saved");return true}
  catch(e){status(e.response?.data?.message||"Could not save. Please retry.");return false}
  finally{lock(false)}
 }
 const today=new Date().toLocaleDateString("sv-SE")
 const due=data?.items.filter(j=>j.date&&j.date<=today&&j.stage!=="Closed")||[]
 return <main className="jobs progressPage">
  <h1>My progress</h1>
  <p role="status">{msg}</p>
  {!data&&!msg&&<p>Loading your progress…</p>}
  {data&&<>
   <section><h2>Applications</h2>
    <p>{due.length} follow-ups due · <a href="/?jobs=1">Find openings</a></p>
    {due.map(j=><p key={j.url}><b>{j.date}</b> · {j.company} · {j.title}</p>)}
    <details><summary>Add an opening from another site</summary>
     <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(await save({...Object.fromEntries(new FormData(f)),action:"external"}))f.reset()}}>
      <label>Company<input required name="company" maxLength={120}/></label>
      <label>Role<input required name="title" maxLength={120}/></label>
      <label>Public HTTPS job link<input required type="url" name="url" maxLength={1500}/></label>
      <button className="primary-button" disabled={busy}>Add opening</button>
     </form>
    </details>
    <fieldset disabled={busy}><Tracker career={data} save={save}/></fieldset>
   </section>
   <History sessions={data.sessions||[]}/>
  </>}
 </main>
}
