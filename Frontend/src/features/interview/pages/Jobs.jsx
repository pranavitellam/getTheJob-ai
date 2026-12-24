import {useEffect,useMemo,useState} from "react"
import api from "../../../api"
import {search,focus} from "./search"
import {compileTaxonomy,buildProfile,withManualSkills} from "../../intelligence/profile.js"
import {rankJobs} from "../../intelligence/match.js"
import ProfilePanel from "../../intelligence/ProfilePanel.jsx"
import Simulator from "../../intelligence/Simulator.jsx"
import {listApplications,createApplication} from "../../tracker/tracker.api"
import AlertsPanel from "../../alerts/AlertsPanel.jsx"
import "./jobs.css"

const STORAGE_KEY="gtj-profile"
const emptyProfile={text:"",source:"",added:[],removed:[],level:"fresher"}
function loadSaved(){
 try{return {...emptyProfile,...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")}}catch{return emptyProfile}
}
const bandClass=band=>band==="Strong match"?"fit--strong":band==="Good match"?"fit--good":"fit--stretch"

export default function Jobs({report}){
 const title=report?.title || ""
 const reportText=[report?.resume,report?.selfDescription].filter(Boolean).join("\n")
 const [filters,setFilters]=useState({role:title,place:"",early:false})
 const [feed,setFeed]=useState(null)
 const [error,setError]=useState(false)
 const [retry,setRetry]=useState(0)
 const [limit,setLimit]=useState(10)
 const [topic,setTopic]=useState("")
 const [latest,setLatest]=useState(false)
 const [all,setAll]=useState(false)
 const [mine,setMine]=useState(()=>reportText?{...loadSaved(),text:reportText,source:"Plan: "+(title||"Untitled"),added:[],removed:[]}:loadSaved())
 // Job link -> tracker stage, so openings already saved show it
 const [tracked,setTracked]=useState(new Map())
 const [saveError,setSaveError]=useState("")
 useEffect(()=>{
   listApplications().then(list=>setTracked(new Map(list.filter(a=>a.jobUrl).map(a=>[a.jobUrl,a.status])))).catch(()=>{})
 },[])
 const saveJob=async j=>{
   setSaveError("")
   setTracked(t=>new Map(t).set(j.url,"saving"))
   try{
     const app=await createApplication({title:j.title,company:j.company,location:j.location,jobUrl:j.url,
       ...(j.match?{match:{band:j.match.band,score:j.match.score}}:{})})
     setTracked(t=>new Map(t).set(j.url,app.status))
   }catch(e){
     setTracked(t=>{const n=new Map(t);n.delete(j.url);return n})
     if(e.response?.status===409)setTracked(t=>new Map(t).set(j.url,"saved"))
     else setSaveError("Couldn’t save "+j.title+". Try again.")
   }
 }
 useEffect(()=>{
   if(reportText)return // the interview plan already holds the résumé
   try{localStorage.setItem(STORAGE_KEY,JSON.stringify(mine))}catch{/* storage unavailable */}
 },[mine,reportText])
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

 const taxonomy=useMemo(()=>compileTaxonomy(feed?.taxonomy||[]),[feed])
 const names=useMemo(()=>Object.fromEntries(taxonomy.map(s=>[s.id,s.name])),[taxonomy])
 const defaultHours=useMemo(()=>Object.fromEntries(taxonomy.map(s=>[s.id,s.hours])),[taxonomy])
 const profile=useMemo(()=>withManualSkills(buildProfile(mine.text,taxonomy),mine.added,mine.removed),[mine,taxonomy])
 const personal=profile.skills.size>0

 const description=filters.role===title?report?.jobDescription:""
 const results=useMemo(()=>search(feed?.jobs||[],filters,description),[feed,filters,description])
 const ranked=useMemo(()=>personal?rankJobs(results,profile,{text:mine.text,level:mine.level,names}):results,[personal,results,profile,mine.text,mine.level,names])
 const topics=useMemo(()=>focus(results),[results])
 const shown=ranked.filter(j=>!topic||j.skills.includes(topic))
 if(latest)shown.sort((a,b)=>b.date-a.date)
 const counts=personal?ranked.reduce((c,j)=>({...c,[j.match.band]:(c[j.match.band]||0)+1}),{}):{}
 const update=values=>{setTopic("");setAll(false);setLimit(10);setFilters({...filters,...values})}
 const nameList=ids=>ids.map(id=>names[id]||id).join(", ")

 return <section className="jobs">
   <header><h2>Off-campus jobs</h2>
     <p>{report?"Start with your interview role or explore another field.":"Search selected employer career pages and see which openings fit you best."}</p>
   </header>
   {feed&&<ProfilePanel state={mine} setState={setMine} profile={profile} taxonomy={taxonomy} names={names} fromReport={!!reportText}/>}
   {feed&&personal&&<AlertsPanel profile={profile} profileText={mine.text} level={mine.level} search={filters}/>}
   <div className="filters">
     <label>Role or skill<input type="search" placeholder="e.g. Backend engineer, data analyst, robotics" value={filters.role} onChange={e=>update({role:e.target.value})}/></label>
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
         {personal&&<Simulator ranked={ranked} names={names} defaultHours={defaultHours} scoped={!!filters.role.trim()}/>}
         <h3>Skills in these listings</h3>
         <p>Mentions across {results.length} matching listings. Select a skill to see the openings.</p>
         {topics.slice(0,all?topics.length:8).map(([name,n])=><button key={name} aria-pressed={topic===name} onClick={()=>{setTopic(name===topic?"":name);setLimit(10)}}>
           <span>{name}</span><strong>{n}</strong>
           <i style={{width:(100*n/results.length)+"%"}}/>
         </button>)}
         {topics.length>8 && <button onClick={()=>{setAll(!all);setTopic("")}}>{all?"Show fewer skills":"See all "+topics.length+" skills"}</button>}
         {!topics.length&&<p>Too little evidence for a skill ranking. Try a broader role.</p>}
       </aside>
       <div>
         <div className="summary"><h3 aria-live="polite">{shown.length} openings{topic?" · "+topic:""}</h3>
         <select aria-label="Sort openings" value={latest?"date":"match"} onChange={e=>setLatest(e.target.value==="date")}><option value="match">{personal?"Best fit for my profile":"Best match"}</option><option value="date">Recently posted or updated</option></select></div>
         {personal&&ranked.length>0&&<p className="bands">{["Strong match","Good match","Stretch"].map(b=>`${counts[b]||0} ${b.toLowerCase()}`).join(" · ")}</p>}
         {saveError&&<p role="alert">{saveError}</p>}
         {!shown.length&&<p>No matches on these boards. <button onClick={()=>update({early:false,place:"",role:filters.place||filters.early?filters.role:""})}>{filters.place||filters.early?"Search all locations and levels":"Browse all roles"}</button></p>}
         {shown.slice(0,limit).map(j=><article key={j.url}>
            <p>{j.company} · {j.location}</p>
            <h3><a href={j.url} target="_blank" rel="noopener noreferrer">{j.title} ↗</a></h3>
            {j.match?<>
              <p className={"fit "+bandClass(j.match.band)}>{j.match.band} · {j.match.recommendation}</p>
              {j.match.matchedRequired.length+j.match.matchedPreferred.length>0&&<p>You have · {nameList([...j.match.matchedRequired,...j.match.matchedPreferred])}</p>}
              {j.match.missingRequired.length>0&&<p className="missing">Missing (required) · {nameList(j.match.missingRequired)}</p>}
              {j.match.missingPreferred.length>0&&<p>Nice to have · {nameList(j.match.missingPreferred)}</p>}
              <details>
                <summary>Why this match</summary>
                <ul className="why">
                  <li>Required skills: {j.match.matchedRequired.length} of {(j.required||[]).length} {(j.required||[]).length?"":"(none listed)"}</li>
                  <li>Preferred skills: {j.match.matchedPreferred.length} of {(j.preferred||[]).length}</li>
                  <li>Wording similarity with your résumé: {Math.round(j.match.similarity*100)}%</li>
                  <li>Experience fit: {j.match.level>=0.9?"suits your level":j.match.level>=0.5?"possible stretch":j.match.level>0?"likely needs more experience":"senior role"}{j.years!=null?` · asks for ${j.years}+ years`:""}</li>
                  {Object.entries(j.match.evidence).map(([id,line])=><li key={id}><strong>{names[id]||id}</strong> — “{line}”</li>)}
                  {j.match.thin&&<li>This posting lists few recognisable skills, so the score leans on wording and level.</li>}
                </ul>
                <p><small>Score {j.match.score}/100. Compares listed skills with your profile; not a hiring probability.</small></p>
              </details>
            </>:<>
              {j.matching.length>0&&<p className="common">Also in your job description · {j.matching.join(", ")}</p>}
              {j.skills.length>0&&<p>{j.skills.filter(s=>!j.matching.includes(s)).slice(0,8).join(" · ")}</p>}
            </>}
            <div className="job-actions">
              {j.date>0&&<small>{j.published?"Published":"Updated"} {new Date(j.date).toLocaleDateString()}</small>}
              {!tracked.has(j.url)&&<button type="button" className="save-job" onClick={()=>saveJob(j)}>Save to tracker</button>}
              {tracked.get(j.url)==="saving"&&<small role="status">Saving…</small>}
              {tracked.has(j.url)&&tracked.get(j.url)!=="saving"&&<a className="save-job save-job--done" href="/tracker">In tracker · {tracked.get(j.url)}</a>}
            </div>
         </article>)}
         {shown.length>limit&&<button className="primary-button" onClick={()=>setLimit(limit+10)}>Show more openings</button>}
       </div>
     </div>
   </>}
 </section>
}
