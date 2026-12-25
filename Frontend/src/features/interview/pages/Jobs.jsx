import {useEffect,useMemo,useState} from "react"
import api from "../../../api"
import {search,focus,alerts} from "./market.mjs"
import {rank,extract} from "./intelligence"
import {Simulator,Github,Tracker,Alerts} from "./Career"
import {eligible} from "./insights.mjs"
import Feedback,{visit} from "./Feedback"
import Trends from "./Trends"
import Semantic from "./Semantic"
import Insights from "./Insights"
import "./jobs.css"

export default function Jobs({report}){
 const [career,setCareer]=useState({items:[],watch:null})
 const [notice,setNotice]=useState("")
 const [mode,setMode]=useState("Matches")
 const [uploaded,setUploaded]=useState(null)
 const [edit,setEdit]=useState(null)
 const [added,setAdded]=useState([])
 const [target,setTarget]=useState(75)
 const [evidence,setEvidence]=useState([])
 const [onlyGain,setOnlyGain]=useState(false)
 const endpoint="/api/interview/career"
 useEffect(()=>{api.get(endpoint).then(r=>setCareer(r.data)).catch(()=>setNotice("Application history unavailable. Reload to retry."))},[])
 async function save(input){
   try{
     const {data}=await api.post(endpoint,input)
     if(!data.sent)setCareer(data)
     setNotice(data.sent?"Check your email for the code.":"Changes saved.")
     return true
   }catch(e){setNotice(e.response?.data?.message||"Could not save. Please retry.");return false}
 }
 const title=report?.title || ""
 const [filters,setFilters]=useState({role:title,place:"",early:false})
 const [feed,setFeed]=useState(null)
 const [error,setError]=useState(false)
 const [retry,setRetry]=useState(0)
 const [limit,setLimit]=useState(25)
 const [topic,selectTopic]=useState("")
 const [evidenceOnly,setEvidenceOnly]=useState(false)
 const setTopic=value=>{selectTopic(value);setEvidenceOnly(false)}
 const [latest,setLatest]=useState(false)
 const [all,setAll]=useState(false)
 const [compare,setCompare]=useState(false)
 useEffect(()=>{
   const controller=new AbortController()
   let next
   const load=()=>api.get("/api/interview/jobs",{signal:controller.signal}).then(({data})=>{
     if(!Array.isArray(data.jobs))throw Error()
     if(controller.signal.aborted)return
     clearTimeout(next)
     if(data.refreshing)next=setTimeout(load,60000)
     setFeed(data)
     setError(false)
   }).catch(()=>{if(!controller.signal.aborted)setError(true)})
   load()
   const timer=setInterval(()=>{if(!document.hidden)load()},3600000)
   return ()=>{controller.abort();clearInterval(timer);clearTimeout(next)}
 },[retry])
 const description=filters.role===title?report?.jobDescription:""
 const results=useMemo(()=>search(feed?.jobs||[],filters,description),[feed,filters,description])
 const topics=useMemo(()=>focus(results),[results])
 const profile=[report?.resume,report?.selfDescription].filter(Boolean).join(" ").toLowerCase()
 const names=useMemo(()=>focus(feed?.jobs||[]).map(([name])=>name),[feed])
 const known=useMemo(()=>edit??uploaded??extract(profile,names),[edit,uploaded,profile,names])
 const priority=topics.filter(([name])=>!compare||!known.includes(name))
 const choices=topics.map(([name])=>name).filter(name=>!known.includes(name))
 const ranked=useMemo(()=>rank(results,known,added),[results,known,added])
 const simulation=mode==="Simulator"
 const shown=ranked.filter(j=>(!evidenceOnly||eligible(j))&&(!topic||j.skills.includes(topic))&&(!simulation||!onlyGain||(j.coverage!==null&&j.coverage<target&&j.after>=target)))
 if(latest)shown.sort((a,b)=>b.date-a.date)
 else if(known.length||simulation)shown.sort((a,b)=>((simulation?b.after:b.coverage)??-1)-((simulation?a.after:a.coverage)??-1)||b.score-a.score)
 const newJobs=useMemo(()=>alerts(feed?.jobs||[],career.watch),[feed,career.watch])
 const today=new Date().toLocaleDateString("sv-SE")
 const due=career.items.filter(i=>i.date&&i.date<=today&&!["Offer","Closed"].includes(i.stage))
 const reset=()=>{setAdded([]);setOnlyGain(false);setTopic("");setLimit(25)}
 const update=values=>{reset();setTopic("");setAll(false);setLimit(25);setFilters({...filters,...values})}
 return <section className="jobs">
   <header><h2>Off-campus jobs</h2>
     <p>{report?"Start with your interview role or explore another field.":"Search selected employer career pages. No résumé needed."}</p>
   </header>
   <div className="filters">
     <label>Role or skill<input type="search" placeholder="Enter a job title or skill" value={filters.role} onChange={e=>update({role:e.target.value})}/></label>
     <label>Location<input type="search" placeholder="Bengaluru, Pune or Remote" value={filters.place} onChange={e=>update({place:e.target.value})}/></label>
     <label><input type="checkbox" checked={filters.early} onChange={e=>update({early:e.target.checked})}/> Internships &amp; early careers</label>
   </div>
   <p>Separate multiple locations with commas. Leave blank to search everywhere.</p>
   {filters.early && <p>Based on title, employer career level or experience listed in the description. Associate roles may require experience. Check graduation dates and experience requirements with the employer.</p>}
   <nav className="toolnav" aria-label="Career tools">{["Matches","Semantic search","Career insights","Market trends","My skills","Simulator","Applications","Alerts","GitHub","Feedback"].map(m=><button key={m} aria-pressed={mode===m} onClick={()=>{visit(m);setMode(m);setNotice("");setTopic("");setLimit(25)}}>{m}{m==="Applications"?" ("+career.items.length+")":m==="Alerts"&&newJobs.length?" ("+newJobs.length+")":""}</button>)}</nav>
   {notice&&<p role="status" className="message">{notice}</p>}
   {due.length>0&&<p>Follow up with {due.map(i=>i.company).join(", ")}. <button onClick={()=>setMode("Applications")}>Review applications</button></p>}
   {mode==="Applications"&&<Tracker career={career} save={save}/>}
   {mode==="GitHub"&&<>
      <Github evidence={evidence} setEvidence={setEvidence}/>
      {evidence.length>0&&<div className="career"><p>Select repository signals you can explain to an interviewer. Only tracked skills are available.</p>
      {[...new Set(evidence.flatMap(r=>r.skills))].filter(n=>names.includes(n)).map(name=><label key={name}><input type="checkbox" checked={known.includes(name)} onChange={()=>{reset();setEdit(known.includes(name)?known.filter(k=>k!==name):[...known,name])}}/>{name}</label>)}</div>}
   </>}
   {error && <p role="alert">Couldn’t refresh listings. <button onClick={()=>{setError(false);setRetry(retry+1)}}>Try again</button></p>}
   {!feed&&!error&&<p role="status">Checking employer listings…</p>}
   {feed&&<>
     <p className="source">{feed.count} of {feed.total} employer boards checked · {new Date(feed.checked).toLocaleString()} · {feed.jobs.length.toLocaleString()} indexed listings · {feed.refreshing?"Checking more employers…":"Daily refresh"}</p>
     {mode==="Feedback"&&<Feedback jobs={feed.jobs}/>}
     {mode==="Market trends"&&<Trends feed={feed}/>}
     {mode==="Semantic search"&&<Semantic jobs={feed.jobs} filters={filters} known={known} change={setMode} save={save} items={career.items}/>}
     {mode==="Career insights"&&<Insights results={results} names={names} known={known} uploaded={uploaded} apply={skills=>{reset();setEdit(null);setUploaded(skills)}} clear={()=>{reset();setEdit(null);setUploaded(null)}} review={()=>setMode("My skills")} show={skill=>{reset();setTopic(skill);setEvidenceOnly(true);setMode("Matches")}}/>}
     {mode==="Alerts"&&<Alerts career={career} save={save} feed={feed} filters={filters} known={known}/>}
     {mode==="My skills"&&<div className="career"><h3>My skills</h3><p>Review detected skills or enter your own. Changes affect this session. Only select skills you can demonstrate.</p>
      <div className="choices">{names.map(name=><label key={name}><input type="checkbox" checked={known.includes(name)} onChange={()=>{reset();setEdit(known.includes(name)?known.filter(k=>k!==name):[...known,name])}}/>{name}</label>)}</div>
      <button onClick={()=>{reset();setEdit(null)}}>Reset skills</button><button className="primary-button" onClick={()=>setMode("Matches")}>View ranked jobs</button></div>}
     {simulation&&<>
       <Simulator key={JSON.stringify([filters,known])} jobs={ranked} choices={choices} added={added} setAdded={setAdded} target={target} setTarget={setTarget}/>
       <label><input type="checkbox" checked={onlyGain} onChange={e=>setOnlyGain(e.target.checked)}/> Show only openings that cross the target</label>
     </>}
     {(simulation||mode==="Matches")&&<>
     <p>{known.length?known.length+" skills selected. Coverage counts matching topics out of all tracked mentions in each listing.":"Upload a resume in Career insights or select skills in My skills."} Optional skills may count. Check employer requirements.</p>
     <div className="market">
       <aside>
         <h3>What to study</h3>
         <p>Mentions across {results.length} matching listings. Select a topic to see the evidence.</p>
         {known.length>0 && <label><input type="checkbox" checked={compare} onChange={e=>{setCompare(e.target.checked);setTopic("");setAll(false)}}/> Only skills outside my profile</label>}
         {compare && <p>Check My skills to correct missing or inferred skills.</p>}
         {priority.slice(0,all?priority.length:8).map(([name,n])=><button key={name} aria-pressed={topic===name} onClick={()=>{setTopic(name===topic?"":name);setLimit(25)}}>
           <span>{name}</span><strong>{n}</strong>
           <i style={{width:(100*n/results.length)+"%"}}/>
         </button>)}
         {priority.length>8 && <button onClick={()=>{setAll(!all);setTopic("")}}>{all?"Show fewer topics":"See all "+priority.length+" topics"}</button>}
         {!priority.length && topics.length>0 && <p>All tracked terms appear in your profile.</p>}
         {!topics.length&&<p>Too little evidence for a topic ranking. Try a broader role.</p>}
         {topics.length>0&&<p>Counts use a curated keyword list. A mention may be optional.</p>}
       </aside>
       <div>
         {evidenceOnly&&<p>Showing descriptions used in Career insights. <button onClick={()=>setTopic("")}>Clear filter</button></p>}
         <div className="summary"><h3 aria-live="polite">{shown.length} openings{topic?" · "+topic:""}</h3>
         <select aria-label="Sort openings" value={latest?"date":"match"} onChange={e=>setLatest(e.target.value==="date")}><option value="match">Best match</option><option value="date">Recently posted or updated</option></select></div>
         {!shown.length&&<p>{simulation&&onlyGain?"No additional openings at this target. Uncheck the filter to see all results.":"No matches on these boards."} <button onClick={()=>update({early:false,place:"",role:filters.place||filters.early?filters.role:""})}>{filters.place||filters.early?"Search all locations and levels":"Browse all roles"}</button></p>}
         <p>Showing {Math.min(limit,shown.length)} of {shown.length} matches.</p>
         {filters.role.trim() && <details className="outside" open={shown.length<10}>
            <summary>Search other sites for this role</summary>
            <p>These links open separate searches. Their results are excluded from the counts above.</p>
            <a target="_blank" rel="noreferrer" href={"https://www.linkedin.com/jobs/search/?"+new URLSearchParams({keywords:filters.role,location:filters.place,...(filters.early?{"f_E":"1,2"}:{})})}>LinkedIn ↗</a>{" · "}
            <a target="_blank" rel="noreferrer" href={"https://www.indeed.com/jobs?"+new URLSearchParams({q:filters.role,l:filters.place})}>Indeed ↗</a>{" · "}
            <a target="_blank" rel="noreferrer" href={"https://www.google.com/search?"+new URLSearchParams({q:[filters.role,filters.place,filters.early?"entry level":"", "jobs careers"].join(" ")})}>Google ↗</a>
         </details>}
         {shown.slice(0,limit).map(j=><article key={j.url}>
            {career.items.some(i=>i.url===j.url)?<button className="track" onClick={()=>setMode("Applications")}>Track application</button>:<button className="track" onClick={()=>save({action:"track",url:j.url,stage:"Saved",plan:report?._id})}>Save job</button>}
            <p>{j.company} · {j.location}{j.reason && " · "+j.reason}</p>
            <h3><a href={j.url} target="_blank" rel="noopener noreferrer">{j.title} ↗</a></h3>
            {(known.length>0||simulation)&&j.coverage!==null&&<>
              <p className="common">{j.coverage}% coverage {simulation&&" → "+j.after+"% simulated"} · {j.have.length} of {j.skills.length} topics</p>
              {!!j.have.length&&<p>In profile · {j.have.join(", ")}</p>}
              {!!j.missing.length&&<p>Review · {j.missing.join(", ")}</p>}
            </>}
            {j.titleOnly&&<small>Topics extracted from the title only. Check the full requirements on the employer site.</small>}
            {j.matching.length>0&&<p className="common">Also in your job description · {j.matching.join(", ")}</p>}
            {!known.length&&!simulation&&j.skills.length>0&&<p>{j.skills.filter(s=>!j.matching.includes(s)).slice(0,8).join(" · ")}</p>}
            {j.date>0&&<small>{j.published?"Published":"Updated"} {new Date(j.date).toLocaleDateString()}</small>}
         </article>)}
         {shown.length>limit&&<button className="primary-button" onClick={()=>setLimit(limit+25)}>Show {Math.min(25,shown.length-limit)} more · {shown.length-limit} remaining</button>}
       </div>
     </div></>}
   </>}
 </section>
}
