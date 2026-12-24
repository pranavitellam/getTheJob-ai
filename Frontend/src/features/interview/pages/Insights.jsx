import {useMemo,useState} from "react"
import {analyze} from "./insights.mjs"
import api from "../../../api"
import {extract} from "./intelligence"
import "./insights.css"

export default function Insights({results,known,names,apply,review,show,uploaded,clear}){
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState("")
 const [more,setMore]=useState(false)
 const {sample,roles,demand,gain}=useMemo(()=>analyze(results,known),[results,known])
 async function read(e){
   const file=e.target.files[0]
   e.target.value=""
   if(!file)return
   setError("")
   if(file.size>3145728)return setError("Choose a PDF under 3 MB.")
   setBusy(true)
   try{
     const data=new FormData()
     data.append("resume",file)
     const response=await api.post("/api/interview/jobs/profile",data,{timeout:30000})
     const skills=extract(response.data.text,names)
     if(!skills.length)setError("No tracked skills detected. Select your skills manually or try another PDF.")
     else apply(skills)
   }catch(err){setError(err.response?.data?.message||"Could not read this file. Try a text PDF under 3 MB.")}
   finally{setBusy(false)}
 }
 return <div className="insights">
   <div className="profileBar">
     <div><h3>Career insights</h3>
       <p>Clear the role field to explore across professions. Location and early-career filters apply.</p>
       <p>We read the PDF in memory. Only detected skills stay in this session. No AI report is created.</p>
     </div>
     <div><label className="pdfPick">{busy?"Reading PDF...":uploaded?"Replace resume":"Upload resume PDF"}
       <input aria-label="Upload resume PDF" type="file" accept=".pdf,application/pdf" disabled={busy} onChange={read}/></label>
       <button onClick={review}>Review skills ({known.length})</button>
       {uploaded&&<button disabled={busy} onClick={clear}>Remove resume skills</button>}
     </div>
   </div>
   {error&&<p role="alert">{error}</p>}
   {uploaded&&<p role="status">Resume loaded. Current skills: {known.join(", ")||"None selected"}</p>}
   <p>Analysis covers {sample.toLocaleString()} of {results.length.toLocaleString()} filtered listings. Title-only listings and descriptions without tracked skills are excluded.</p>
   <div className="insightGrid">
     <div><h3>Roles to explore</h3>
       {!known.length?<p>Upload your resume or <button onClick={review}>select skills</button> to see recommended roles.</p>:
         !roles.length?<p>No close matches. Broaden your filters or review your skills.</p>:<>
         <p>Ranked by skill overlap, with more weight given to multiple shared skills and stronger evidence. Coverage measures matched skill mentions across the group, including optional skills. It does not predict hiring odds.</p>
         {roles.slice(0,more?30:6).map(r=><details key={r.name}>
           <summary>{r.name} <strong>{r.coverage}%</strong>
             <small>{r.jobs.length} {r.jobs.length===1?"listing":"listings"} &middot; {[...r.shared].slice(0,5).join(", ")}</small>
           </summary>
           <p>{r.hits} of {r.total} skill mentions match. Check experience requirements for each opening.</p>
           {r.jobs.slice(0,10).map(j=><a key={j.url} href={j.url} target="_blank" rel="noreferrer">{j.title} &middot; {j.company} &middot; {j.location} &#8599;</a>)}
           {r.jobs.length>10&&<p>Showing 10 examples.</p>}
         </details>)}
         {roles.length>6&&<button onClick={()=>setMore(!more)}>{more?"Show fewer":"Explore more roles"}</button>}
         </>}
     </div>
     <div><h3>Skills in demand</h3>
       <p>Select a skill to see listings. A check mark means it is in your profile.</p>
       {gain&&<p className="gain">Adding <b>{gain[0]}</b> would bring {gain[1]} more partially matched {gain[1]===1?"listing":"listings"} to at least 75% skill coverage.</p>}
       {!sample&&<p>No descriptions with tracked skills in this search.</p>}
       {demand.slice(0,12).map(([s,n])=><button className="demand" key={s} onClick={()=>show(s)}>
         <span>{known.includes(s)?"\u2713 ":""}{s}</span><span>{n.toLocaleString()} &middot; {(100*n/sample).toFixed(1)}%</span>
         <i style={{width:100*n/sample+"%"}}/>
       </button>)}
     </div>
   </div>
 </div>
}
