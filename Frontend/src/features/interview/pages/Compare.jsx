import {useState} from "react"
import api from "../../../api"
import {chunks,prepare,score,similarity,suggest} from "./match.mjs"
import "./compare.css"

async function read(file){
 if(!file.size||file.size>3145728||!file.name.toLowerCase().endsWith(".pdf"))throw Error("Choose a nonempty PDF up to 3 MB.")
 const data=new FormData()
 data.append("resume",file)
 const {data:{text}}=await api.post("/api/interview/jobs/profile",data,{timeout:60000})
 if(!text?.trim())throw Error("No readable text. Try a PDF with selectable text.")
 return text
}
async function embed(input,status){
 const worker=new Worker(new URL("./semantic.worker.js",import.meta.url),{type:"module"})
 let timer
 try{
  return await new Promise(resolve=>{
   timer=setTimeout(()=>resolve(null),90000)
   worker.onerror=()=>resolve(null)
   worker.onmessage=({data})=>{
    if(data.progress)status("Comparing passages · "+data.progress+" / "+data.total)
    else resolve(data.vectors)
   }
   worker.postMessage(input)
  })
 }finally{clearTimeout(timer);worker.terminate()}
}
const delta=n=>n>0?"+"+n:String(n)
export default function Compare(){
 const [jd,job]=useState(""),[terms,edit]=useState(null),[results,show]=useState([]),[busy,status]=useState(""),[error,warn]=useState("")
 const keywords=terms??suggest(jd).join(", ")
 async function run(event){
  event.preventDefault()
  const files=Array.from(event.currentTarget.querySelectorAll("input")).map(i=>i.files[0]).filter(Boolean)
  warn("");show([])
  if(!jd.trim()||!keywords.split(/[,;\n]/).some(s=>/[\p{L}\d]/u.test(s)))return warn("Enter the job description and at least one skill.")
  status("Reading PDF text…")
  try{
   const texts=await Promise.all(files.map(read))
   const target=chunks(jd),parts=texts.map(chunks)
   status("Loading the language model in your browser. The first download can take a minute.")
   const vectors=await embed([...target,...parts.flat()],status).catch(()=>null)
   let offset=target.length
   show(texts.map((t,i)=>{
    const end=offset+parts[i].length
    const sem=vectors?similarity(vectors.slice(0,target.length),vectors.slice(offset,end)):null
    offset=end
    return {...score(prepare(t,keywords),sem),name:files[i].name}
   }))
  }catch(e){warn(e.isAxiosError?"Could not read the PDF. Check your connection and sign-in, then try a text-based PDF.":e.message)}
  finally{status("")}
 }
 return <main className="compare">
  <h1>Résumé check</h1>
  <p>See how your résumé fits a role. Add a second version to see what changed.</p>
  <form onSubmit={run} onChange={()=>{show([]);warn("")}}>
   <fieldset disabled={!!busy}>
    <label>Job description<textarea required rows="4" maxLength={25000} value={jd} onChange={e=>{job(e.target.value);edit(null)}} placeholder="Paste the responsibilities and qualifications" /></label>
    <label>Required skills · edit the suggestions or add your own, separated by commas<textarea required rows="2" maxLength={1500} value={keywords} onChange={e=>edit(e.target.value)} placeholder="Enter the skills this role requires" /></label>
    <div className="versions">{["A · Original","B · Revision (optional)"].map((s,i)=><label key={s}>{s}<input type="file" required={!i} accept=".pdf" /></label>)}</div>
    <p>PDF only · 3 MB each. Our server extracts the text. Your browser calculates the score without Gemini.</p>
    <button>Check match</button>
   </fieldset>
  </form>
  <p role="status">{busy||error}</p>
  {results.length===2&&<h2>Change from A to B · {delta(results[1].total-results[0].total)} points</h2>}
  <div className="versions">{results.map((r,i)=><article key={i}>
   <strong>{i?"B":"A"} · {r.name}</strong>
   <h2>{r.total}/{r.max} {r.max===75?"partial":"match"}</h2>
   <p>{r.missing.length?"No mention found for "+r.missing.join(", "):"All selected terms found."}</p>
   {r.rows.map((row,k)=><section key={row.label}>
    <b>{row.label} · {row.value??"—"}/{row.max} {i===1&&row.value!=null&&"("+delta(row.value-results[0].rows[k].value)+")"}</b>
    <p>{row.detail}</p>
    {!!row.hits?.length&&<details><summary>View evidence</summary>{row.hits.map(h=><p key={h.name}><b>{h.name}</b> — {h.line}</p>)}</details>}
   </section>)}
  </article>)}</div>
  <details><summary>How GetTheJob estimates fit</summary>
   <p>Each selected skill counts equally. We count mentions once across the PDF (35 points), then separately under experience (15) and project headings (15). Use clear headings like Work Experience and Projects. Missing sections score zero. Mentions alone cannot prove proficiency.</p>
   <p>MiniLM compares up to 12 samples of 72 words per document using cosine similarity (25). Structure checks email, headings, bullets and dates (10). PDF extraction can miss details. These experimental weights have no employer validation and cannot predict hiring decisions.</p>
  </details>
 </main>
}
