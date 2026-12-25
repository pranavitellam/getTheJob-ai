import {useEffect,useState,useRef} from "react"
import api from "../../../api"
import {shortlist,documents,rerank} from "./semantic.mjs"
const endpoint="/api/interview/jobs/research"
export function visit(tool){
 if(tool!=="Feedback"&&sessionStorage.getItem("gtjUsage")==="yes")
   api.post(endpoint,{kind:"visit",tool}).catch(()=>{})
}
function shuffle(rows){
 const copy=[...rows]
 for(let i=copy.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   ;[copy[i],copy[j]]=[copy[j],copy[i]]
 }
 return copy
}
export default function Feedback({jobs}){
 const [data,setData]=useState(null),[notice,setNotice]=useState("")
 const [consent,setConsent]=useState(()=>sessionStorage.getItem("gtjUsage")==="yes")
 const [tool,setTool]=useState("Matches"),[rating,setRating]=useState(""),[reason,setReason]=useState("")
 const [prompt,setPrompt]=useState("Data analyst"),[batch,setBatch]=useState([])
 const [labels,setLabels]=useState([]),[busy,setBusy]=useState(false)
 const worker=useRef(null)
 async function load(){
   try{const {data:d}=await api.get(endpoint);if(!d.prompts)throw Error();setData(d)}
   catch{setNotice("Could not load feedback. Please retry.")}
 }
 useEffect(()=>{load();return ()=>worker.current?.terminate()},[])
 async function submit(body){
   setBusy(true)
   try{
     await api.post(endpoint,body)
     if(body.kind==="review"){setBatch([]);setLabels([])}
     else{setRating("");setReason("")}
     setNotice("Saved. Thank you for helping improve GetTheJob.")
     await load()
   }catch(e){setNotice(e.response?.data?.message||"Could not save. Please retry.")}
   finally{setBusy(false)}
 }
 function start(){
   const pool=shortlist(jobs,{role:prompt,place:"",early:false},[]).selected
   const urls=new Set(pool.map(j=>j.url))
   const others=shuffle(jobs.filter(j=>!urls.has(j.url)))
   const rows=shuffle([...pool.slice(0,5),...others.slice(0,3)])
   if(rows.length!==8){setNotice("Not enough listings for this review.");return}
   setBatch(rows);setLabels(Array(8).fill(null));setNotice("")
 }
 function compare(){
   setBusy(true);setNotice("Scoring locally with MiniLM. First use downloads the model.")
   let timer
   function fail(){clearTimeout(timer);worker.current?.terminate();setBusy(false);setNotice("Model unavailable. Your responses have not been sent. Please retry.")}
   try{
     const w=new Worker(new URL("./semantic.worker.js",import.meta.url),{type:"module"})
     worker.current=w
     timer=setTimeout(fail,120000)
     w.onerror=fail
     w.onmessage=({data})=>{
       if(data.progress)return
       if(data.failed)return fail()
       clearTimeout(timer);w.terminate()
       try{
         const {selected}=shortlist(batch,{role:prompt,place:"",early:false},[])
         const urls=batch.map(j=>j.url)
         const ordered=[data.vectors[0],...selected.map(j=>data.vectors[1+urls.indexOf(j.url)])]
         const hybrid=rerank(selected,ordered).slice(0,3).map(j=>urls.indexOf(j.url))
         submit({kind:"review",prompt,labels,urls,hybrid,baseline:[]})
       }catch{fail()}
     }
     w.postMessage([prompt,...documents(batch)])
   }catch{fail()}
 }
 if(!data)return <p role="status">{notice||"Loading feedback..."} {notice&&<button onClick={load}>Retry</button>}</p>
 const review=data.review[0]
 return <section className="trend">
 <h3>Feedback &amp; usage</h3>
 <p>Participation is optional. Responses are linked to your account. Signed-in users see totals and averages. We store no resume text or personal searches here.</p>
 <label><input type="checkbox" checked={consent} onChange={e=>{
    sessionStorage.setItem("gtjUsage",e.target.checked?"yes":"no");setConsent(e.target.checked)
 }}/> Count my career tab selections in this browser tab until it closes</label>
 <p>One record per account, feature and UTC day. Uncheck to stop future collection.</p>
 <article>
 <h3>Rate a feature</h3>
 <div className="filters">
 <label>Feature<select value={tool} onChange={e=>setTool(e.target.value)}>{data.tools.map(t=><option key={t}>{t}</option>)}</select></label>
 <label>Usefulness<select value={rating} onChange={e=>setRating(e.target.value)}><option value="">Choose rating</option>{[1,2,3,4,5].map(n=><option value={n} key={n}>{n} / 5</option>)}</select></label>
 <label>Reason<select value={reason} onChange={e=>setReason(e.target.value)}><option value="">Choose reason</option>{data.reasons.map(t=><option key={t}>{t}</option>)}</select></label>
 </div>
 <button className="primary-button" disabled={!rating||!reason||busy} onClick={()=>submit({kind:"feedback",tool,rating:Number(rating),reason})}>Submit feedback</button>
 <p>Only your latest rating per feature counts.</p>
 </article>
 <article><h3>Community activity</h3>
 <p>Last 30 UTC days. Active accounts include only people who opted in and selected a tab. Account-days count each participating account once per day per feature.</p>
 <div style={{overflowX:"auto"}}><table><thead><tr><th>Feature</th><th>Active accounts</th><th>Account-days</th><th>Ratings</th><th>Mean / 5</th></tr></thead>
 <tbody>{data.tools.map(t=>{
  const a=data.activity.find(x=>x._id===t),f=data.feedback.find(x=>x._id===t)
  return <tr key={t}><td>{t}</td><td>{a?.users||0}</td><td>{a?.days||0}</td><td>{f?.count||0}</td><td>{f?f.avg.toFixed(1):"-"}</td></tr>
 })}</tbody></table></div>
 <p>{data.themes.map(t=>t._id+" ("+t.count+")").join(" / ")||"No ratings yet."} <button onClick={load}>Refresh totals</button></p>
 </article>
 <article><h3>Blind relevance review</h3>
 <p>How well does each listing fit the requested work? Ignore location and seniority. The order is shuffled and both rankings are hidden. Submitting stores the prompt, listings, your grades and rankings. Only the latest review per account and prompt counts.</p>
 <p>You reviewed {data.done.length} of {data.prompts.length} prompts in the last 30 days.</p>
 <label>Review prompt<select disabled={busy||!!batch.length} value={prompt} onChange={e=>setPrompt(e.target.value)}>{data.prompts.map(t=><option key={t} value={t}>{t}{data.done.includes(t)?" (reviewed)":""}</option>)}</select></label>
 {!batch.length?<button disabled={busy} className="primary-button" onClick={start}>Start blind review</button>:<>
 {batch.map((j,i)=><article key={j.url}>
 <a href={j.url} target="_blank" rel="noreferrer">{j.title} &#8599;</a>
 <p>{j.company} &middot; {j.location} &middot; {j.skills.join(", ")}</p>
 <label>Relevance to {prompt}<select disabled={busy} value={labels[i]??""} onChange={e=>setLabels(labels.map((x,k)=>k===i?(e.target.value===""?null:Number(e.target.value)):x))}>
 <option value="">Choose grade</option>{["Unrelated","Some overlap","Good fit","Direct fit"].map((t,n)=><option key={t} value={n}>{t}</option>)}</select></label></article>)}
 <button className="primary-button" disabled={busy||labels.includes(null)} onClick={compare}>Submit {labels.filter(x=>x!==null).length} of 8 grades</button>{" "}
 <button disabled={busy} onClick={()=>setBatch([])}>Discard review</button></>}
 </article>
 {notice&&<p role="status" className="message">{notice}</p>}
 <article><h3>Community evaluation</h3>
 <p>Each review compares keyword and hybrid ranking on five shortlisted listings plus three random alternatives. Precision@3 counts any overlap as relevant. NDCG@3 gives more credit to stronger matches ranked higher. Results are averaged over reviews in the last 30 days. Rankings use the review pool only. Hybrid scores come from participating browsers.</p>
 {review?<><p>{review.people} accounts &middot; {review.queries} prompts &middot; {review.count*8} grades</p>
 <table><thead><tr><th>Method</th><th>Precision@3</th><th>NDCG@3</th></tr></thead><tbody>
 <tr><td>Keyword</td><td>{review.kp.toFixed(3)}</td><td>{review.kn.toFixed(3)}</td></tr>
 <tr><td>Hybrid</td><td>{review.hp.toFixed(3)}</td><td>{review.hn.toFixed(3)}</td></tr></tbody></table></>:<p>No completed reviews yet. Synthetic benchmark results are excluded.</p>}
 </article></section>
}
