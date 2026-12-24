import {useEffect,useMemo,useState} from "react"
import api from "../../../api"
import {search,focus} from "./search"
import "./jobs.css"

export default function Jobs({report}){
 const title=report?.title || ""
 const [filters,setFilters]=useState({role:title,place:"",early:false})
 const [feed,setFeed]=useState(null)
 const [error,setError]=useState(false)
 const [retry,setRetry]=useState(0)
 const [limit,setLimit]=useState(10)
 const [topic,setTopic]=useState("")
 const [latest,setLatest]=useState(false)
 const [all,setAll]=useState(false)
 const [compare,setCompare]=useState(false)
 useEffect(()=>{
   const controller=new AbortController()
   const load=()=>api.get("/api/interview/jobs",{signal:controller.signal}).then(({data})=>{
     if(!Array.isArray(data.jobs))throw Error()
     setFeed(data)
     setError(false)
   }).catch(()=>{if(!controller.signal.aborted)setError(true)})
   load()
   const timer=setInterval(()=>{if(!document.hidden)load()},3600000)
   return ()=>{controller.abort();clearInterval(timer)}
 },[retry])
 const description=filters.role===title?report?.jobDescription:""
 const results=useMemo(()=>search(feed?.jobs||[],filters,description),[feed,filters,description])
 const topics=useMemo(()=>focus(results),[results])
 const profile=[report?.resume,report?.selfDescription].filter(Boolean).join(" ").toLowerCase()
 const priority=topics.filter(([name])=>!compare||!profile.includes(name.toLowerCase()))
 const shown=results.filter(j=>!topic||j.skills.includes(topic))
 if(latest)shown.sort((a,b)=>b.date-a.date)
 const update=values=>{setTopic("");setAll(false);setLimit(10);setFilters({...filters,...values})}
 return <section className="jobs">
   <header><h2>Off-campus jobs</h2>
     <p>{report?"Start with your interview role or explore another field.":"Search selected employer career pages. No résumé needed."}</p>
   </header>
   <div className="filters">
     <label>Role or skill<input type="search" placeholder="Mobile robotics" value={filters.role} onChange={e=>update({role:e.target.value})}/></label>
     <label>Location<input type="search" placeholder="City, country or remote" value={filters.place} onChange={e=>update({place:e.target.value})}/></label>
     <label><input type="checkbox" checked={filters.early} onChange={e=>update({early:e.target.checked})}/> Internships &amp; early careers</label>
   </div>
   {filters.early && <p>Based on job title. Check graduation dates and experience requirements with the employer.</p>}
   {error && <p role="alert">Couldn’t refresh listings. <button onClick={()=>{setError(false);setRetry(retry+1)}}>Try again</button></p>}
   {!feed&&!error&&<p role="status">Checking employer listings…</p>}
   {feed&&<>
     <p className="source">{feed.count} of {feed.total} employer boards checked · {new Date(feed.checked).toLocaleString()} · Daily refresh</p>
     <div className="market">
       <aside>
         <h3>What to study</h3>
         <p>Mentions across {results.length} matching listings. Select a topic to see the evidence.</p>
         {profile && <label><input type="checkbox" checked={compare} onChange={e=>{setCompare(e.target.checked);setTopic("");setAll(false)}}/> Only topics absent from my profile text</label>}
         {compare && <p>Exact wording only. You may have used another name for the same skill.</p>}
         {priority.slice(0,all?priority.length:8).map(([name,n])=><button key={name} aria-pressed={topic===name} onClick={()=>{setTopic(name===topic?"":name);setLimit(10)}}>
           <span>{name}</span><strong>{n}</strong>
           <i style={{width:(100*n/results.length)+"%"}}/>
         </button>)}
         {priority.length>8 && <button onClick={()=>{setAll(!all);setTopic("")}}>{all?"Show fewer topics":"See all "+priority.length+" topics"}</button>}
         {!priority.length && topics.length>0 && <p>All tracked terms appear in your profile.</p>}
         {!topics.length&&<p>Too little evidence for a topic ranking. Try a broader role.</p>}
         {topics.length>0&&<p>Counts use a curated keyword list. A mention may be optional.</p>}
       </aside>
       <div>
         <div className="summary"><h3 aria-live="polite">{shown.length} openings{topic?" · "+topic:""}</h3>
         <select aria-label="Sort openings" value={latest?"date":"match"} onChange={e=>setLatest(e.target.value==="date")}><option value="match">Best match</option><option value="date">Recently posted or updated</option></select></div>
         {!shown.length&&<p>No matches on these boards. <button onClick={()=>update({early:false,place:"",role:filters.place||filters.early?filters.role:""})}>{filters.place||filters.early?"Search all locations and levels":"Browse all roles"}</button></p>}
         {shown.slice(0,limit).map(j=><article key={j.url}>
            <p>{j.company} · {j.location}</p>
            <h3><a href={j.url} target="_blank" rel="noopener noreferrer">{j.title} ↗</a></h3>
            {j.matching.length>0&&<p className="common">Also in your job description · {j.matching.join(", ")}</p>}
            {j.skills.length>0&&<p>{j.skills.filter(s=>!j.matching.includes(s)).slice(0,8).join(" · ")}</p>}
            {j.date>0&&<small>{j.published?"Published":"Updated"} {new Date(j.date).toLocaleDateString()}</small>}
         </article>)}
         {shown.length>limit&&<button className="primary-button" onClick={()=>setLimit(limit+10)}>Show more openings</button>}
       </div>
     </div>
   </>}
 </section>
}
