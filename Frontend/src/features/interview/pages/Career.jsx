import {useState} from "react"
import {optimize} from "./intelligence"
import {alerts} from "./market.mjs"
import "./career.css"

export function Simulator({jobs,choices,added,setAdded,target,setTarget}){
 const [budget,setBudget]=useState(30)
 const [hours,setHours]=useState({})
 const [plan,setPlan]=useState(null)
 const options=choices.slice(0,10).map(name=>({name,hours:hours[name]??10}))
 const before=jobs.filter(j=>j.coverage!==null&&j.coverage>=target).length
 const after=jobs.filter(j=>j.after!==null&&j.after>=target).length
 const total=jobs.filter(j=>j.coverage!==null).length
 return <div className="career">
 <h3>What if I learned…</h3>
 <p>Of {total} listings with tracked skills, how many would meet your target? Each mentioned topic counts equally. This is a scenario, not an eligibility assessment.</p>
 <div className="rangeRow"><strong>{before} → {after} openings</strong>
 <label>Coverage target <select value={target} onChange={e=>{setTarget(+e.target.value);setPlan(null)}}>{[50,60,70,75,80,90,100].map(n=><option key={n} value={n}>{n}%</option>)}</select></label>
 <label>Study budget (hours) <input type="number" min="1" max="10000" value={budget} onChange={e=>{setBudget(Math.max(0,+e.target.value));setPlan(null)}}/></label></div>
 <p>Edit the estimated hours for each topic. The optimizer checks every combination of the ten most frequent missing topics within your budget.</p>
 <div className="choices">{options.map(o=><div key={o.name}>
 <label><input type="checkbox" checked={added.includes(o.name)} onChange={()=>{setPlan(null);setAdded(added.includes(o.name)?added.filter(s=>s!==o.name):[...added,o.name])}}/> {o.name}</label>
 <input aria-label={o.name+" hours"} type="number" min="1" value={o.hours} onChange={e=>{setHours({...hours,[o.name]:Math.max(1,+e.target.value)});setPlan(null)}}/> h</div>)}</div>
 <button className="primary-button" onClick={()=>{const best=optimize(jobs,options,budget,target);setAdded(best.names);setPlan(best)}}>Optimize my time</button>
 <button onClick={()=>{setAdded([]);setPlan(null)}}>Reset scenario</button>
 {plan&&<p role="status">{plan.gain?plan.names.join(" + ")+" · "+plan.hours+" hours · "+plan.gain+" additional "+(plan.gain===1?"opening":"openings")+" at target":"No combination in this budget reaches the target for additional listings. Try more hours or a lower target."}</p>}
 </div>
}
export function Github({evidence,setEvidence}){
 const [name,setName]=useState("")
 const [status,setStatus]=useState("")
 async function inspect(){
   if(!/^[a-z0-9-]{1,39}$/i.test(name))return setStatus("Enter a GitHub username.")
   setStatus("Checking public repositories…")
   setEvidence([])
   async function read(url){
     const r=await fetch("https://api.github.com/"+url,{credentials:"omit",referrerPolicy:"no-referrer"})
     if(!r.ok)throw Error()
     return r.json()
   }
   try{
    const repos=(await read("users/"+name+"/repos?per_page=30&sort=pushed")).filter(r=>!r.fork&&r.size).slice(0,6)
    const data=await Promise.all(repos.map(async r=>{
      const skills=new Set(r.language?[r.language]:[])
      let failed=false
      try{
        const tree=await read("repos/"+r.full_name+"/git/trees/"+encodeURIComponent(r.default_branch)+"?recursive=1")
        for(const {path} of tree.tree){
          if(/node_modules|vendor|dist\//.test(path))continue
          if(/(^|\/)Dockerfile(\.|$)/.test(path))skills.add("Docker")
          if(/^\.github\/workflows\/.*\.ya?ml$/.test(path))skills.add("CI/CD")
          if(/\.tsx?$/.test(path))skills.add("TypeScript")
          if(/\.py$/.test(path))skills.add("Python")
          if(/\.sql$/i.test(path))skills.add("SQL")
          if(/\.cpp$/.test(path))skills.add("C++")
          if(/\.go$/.test(path))skills.add("Go")
        }
      }catch{failed=true}
      return {url:r.html_url,name:r.name,skills:[...skills],failed}
    }))
    setEvidence(data)
    setStatus(data.length?"Review these signals before adding them. File presence cannot prove proficiency or authorship.":"No public non-fork repositories found.")
   }catch{setStatus("GitHub unavailable. Check the username or try again after the public API rate limit resets.")}
 }
 return <div className="career"><h3>GitHub evidence</h3><p>Checks primary languages and file paths in up to six recently pushed public repositories. Only the username goes to GitHub. Your résumé stays here.</p>
 <input aria-label="GitHub username" placeholder="GitHub username" value={name} onChange={e=>setName(e.target.value.trim())}/>
 <button className="primary-button" disabled={status.startsWith("Checking")} onClick={inspect}>Check repositories</button>
 <p role="status">{status}</p>{evidence.map(r=><p key={r.url}><a href={r.url} target="_blank" rel="noreferrer">{r.name}</a> · {r.skills.join(", ")||"No tracked evidence"} {r.failed?"(language only)":""}</p>)}</div>
}
function Application({item,save}){
 const [edit,setEdit]=useState(item)
 const field=k=>({value:edit[k]||"",onChange:e=>setEdit({...edit,[k]:e.target.value})})
 return <article><h3><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a></h3><p>{item.company} · {item.location} {item.plan&&<a href={"/interview/"+item.plan}>Interview plan</a>}</p>
 <div className="rangeRow"><label>Status<select {...field("stage")}>{["Saved","Applied","Interview","Offer","Closed"].map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Follow up<input type="date" {...field("date")}/></label>
 <label>Résumé version<input maxLength={100} {...field("version")}/></label>
 <label>Notes<input maxLength={700} {...field("note")}/></label></div>
 <button className="primary-button" onClick={()=>save({...edit,action:"track"})}>Save changes</button>
 </article>
}
export function Tracker({career,save}){
 const [stage,setStage]=useState("")
 return <div className="career"><h3>Applications</h3>
 <div className="rangeRow">{["","Saved","Applied","Interview","Offer","Closed"].map(s=><button key={s} aria-pressed={stage===s} onClick={()=>setStage(s)}>{s||"All"} ({career.items.filter(i=>!s||i.stage===s).length})</button>)}</div>
 {!career.items.length&&<p>Choose Save job on a listing to track your application here.</p>}
 {career.items.filter(i=>!stage||i.stage===stage).map(item=><Application item={item} key={item.url} save={save}/>)}</div>
}
export function Alerts({career,save,feed,filters,known}){
 const [threshold,setThreshold]=useState(0)
 const [sent,setSent]=useState(false)
 const [code,setCode]=useState("")
 const w=career.watch
 const matches=alerts(feed.jobs,w)
 return <div className="career"><h3>New job alerts</h3>
 <p>Save one role and location search. New listings first seen after saving appear here. A new alert replaces your previous one.</p>
 <label>Minimum skill coverage<select value={threshold} onChange={e=>setThreshold(+e.target.value)}>{[0,50,60,75,90].map(n=><option key={n} value={n}>{n}%</option>)}</select></label>
 <p>{filters.role||"Enter a role above"} · {filters.place||"All locations"}{filters.early?" · Early careers":""}</p>
 {threshold>0&&<p>Saves a snapshot of your current skill names. Update it after changing your profile.</p>}
 <button disabled={!filters.role.trim()||!!(threshold&&!known.length)} className="primary-button" onClick={()=>save({action:"watch",...filters,threshold,skills:threshold?known:[]})}>{w?"Replace alert":"Save alert"}</button>
 {w&&<><button onClick={()=>save({action:"stop"})}>Stop alert</button>
 <p>Watching {w.role} · {w.place||"All locations"} · {w.threshold}% minimum · {matches.length} new matches since {new Date(w.since).toLocaleDateString()}</p>
 {matches.slice(0,30).map(j=><p key={j.url}><a href={j.url} target="_blank" rel="noreferrer">{j.company} · {j.title}</a></p>)}
 {career.available?career.email?<button onClick={()=>save({action:"disable"})}>Disable daily emails</button>:sent?<><input aria-label="Email code" value={code} onChange={e=>setCode(e.target.value)}/><button onClick={()=>save({action:"confirm",code})}>Confirm daily emails</button></>:<button onClick={async()=>{if(await save({action:"request"}))setSent(true)}}>Send verification code to my account email</button>:<p>In-app alerts active. Email delivery is not configured.</p>}</>}
 </div>
}
