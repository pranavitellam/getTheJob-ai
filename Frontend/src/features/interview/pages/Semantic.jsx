import {useEffect,useRef,useState} from "react"
import {cases,fixtures,documents,evaluate,shortlist,rerank} from "./semantic.mjs"

function Scores({values}){
 return <span>{(100*values[0]).toFixed(1)}% / {values[1].toFixed(3)}</span>
}
export default function Semantic({jobs,filters,known,change,save,items}){
 const worker=useRef(null)
 const timer=useRef(null)
 const [busy,setBusy]=useState("")
 const [error,setError]=useState("")
 const [result,setResult]=useState(null)
 const [report,setReport]=useState(null)
 const key=JSON.stringify([filters,known])
 function stop(){
   clearTimeout(timer.current)
   worker.current?.terminate()
   worker.current=null
 }
 useEffect(()=>()=>stop(),[])
 function run(test){
   const role=filters.role.trim()
   const pool=test?null:shortlist(jobs,filters,known)
   setError("")
   if(!test&&!pool.selected.length){setResult(null);setError("No listings in this location and career level. Try broader filters.");return}
   const inputs=test?[...cases.map(c=>c[0]),...documents(fixtures)]:[[role,...known].filter(Boolean).join(". ").slice(0,350),...documents(pool.selected)]
   setBusy("Preparing the model on this device...")
   function fail(){
     stop()
     setBusy("")
     setError("Model unavailable. Check your connection or use Matches for keyword search.")
   }
   try{
     worker.current??=new Worker(new URL("./semantic.worker.js",import.meta.url),{type:"module"})
     const w=worker.current
     timer.current=setTimeout(fail,120000)
     w.onerror=fail
     w.onmessage=({data})=>{
       if(worker.current!==w)return
       if(data.failed)return fail()
       if(data.progress)return setBusy("Comparing text "+data.progress+" / "+data.total)
       clearTimeout(timer.current)
       try{
         if(test)setReport(evaluate(data.vectors))
         else setResult({key,jobs,total:pool.total,rows:rerank(pool.selected,data.vectors)})
         setBusy("")
       }catch{fail()}
     }
     w.postMessage(inputs)
   }catch{fail()}
 }
 const ready=result?.key===key&&result.jobs===jobs
 return <div className="insights">
   <div className="profileBar">
     <div><h3>Semantic search</h3>
       <p>Describe the work you want in the role field above. Try ?building dashboards for sales teams? or ?planning inventory and deliveries?.</p>
       <p>{known.length?known.length+" profile skills included. ":""}<button onClick={()=>change("Career insights")}>Use resume skills</button> or <button onClick={()=>change("My skills")}>choose skills</button>.</p>
     </div>
     <div><button className="primary-button" disabled={!!busy||(!known.length&&!filters.role.trim())} onClick={()=>run(false)}>Find related jobs</button>
     <p>First use downloads MiniLM and its runtime. Matching runs in your browser. No paid API.</p></div>
   </div>
   {busy&&<p role="status">{busy} <button onClick={()=>{stop();setBusy("")}}>Cancel</button></p>}
   {error&&<p role="alert">{error} <button onClick={()=>change("Matches")}>View matches</button></p>}
   {result&&!ready&&<p>Results changed. Run the search again for the current filters.</p>}
   {ready&&<>
     <h3>Closest listings</h3>
     <p>Ranked {result.rows.length} candidates from {result.total.toLocaleString()} listings after location and career filters. The shortlist uses words and skills, with up to two listings per exact title. Results can include weak matches.</p>
     <p>Ranking combines sentence similarity (72%), shortlist relevance (16%) and skill overlap (12%). Similarity compares your query and selected skills with titles and tracked topics. It is not a hiring probability.</p>
     {result.rows.map(j=><article key={j.url}>
       <button className="track" onClick={()=>items.some(x=>x.url===j.url)?change("Applications"):save({action:"track",url:j.url,stage:"Saved"})}>{items.some(x=>x.url===j.url)?"View saved job":"Save job"}</button>
       <p>{j.company} &middot; {j.location}</p>
       <h3><a href={j.url} target="_blank" rel="noreferrer">{j.title} &#8599;</a></h3>
       <p>Cosine similarity {j.similarity.toFixed(2)} {j.titleOnly?" (title only)":""}</p>
       {!!known.length&&<p>Shared skills &middot; {j.shared.join(", ")||"None detected"}</p>}
     </article>)}
   </>}
   <details><summary>How does it compare with keyword search?</summary>
     <p>Run eight synthetic queries against 24 labeled example listings. Each has three relevant jobs graded 3, 2 and 1. Precision@3 counts relevant results among the first three. NDCG@3 rewards placing stronger matches first. Both are averaged over queries.</p>
     <p>This small demonstration includes every candidate. It does not measure shortlist recall on the live index or real applicant outcomes.</p>
     <button className="primary-button" disabled={!!busy} onClick={()=>run(true)}>Run benchmark</button>
     {report&&<><p>Precision@3 / NDCG@3</p>
       <p>Keyword <Scores values={report.baseline}/> &middot; Hybrid <Scores values={report.hybrid}/></p>
       {report.rows.map(r=><p key={r.role}><b>{r.role}</b><br/>Keyword <Scores values={r.baseline}/> &middot; Hybrid <Scores values={r.hybrid}/></p>)}</>}
   </details>
 </div>
}
