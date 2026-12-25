import {useEffect,useRef,useState} from "react"
import api from "../../../api"
import "./practice.css"

const labels=["Accuracy","Reasoning","Completeness","Clarity"]
const average=(rows,i)=>(rows.reduce((sum,r)=>sum+r.scores[i],0)/rows.length).toFixed(1)
function Review({rows}){
 return <>
  <h2>Session review</h2>
  <p>Average across {rows.length} answers. For behavioral questions, accuracy reflects relevance and consistency.</p>
  {labels.map((label,i)=><div className="rubric" key={label}>
   <span>{label}</span><progress value={average(rows,i)} max="5" aria-label={label}/><b>{average(rows,i)} / 5</b>
  </div>)}
  <h3>What to practice next</h3>
  <ol>{rows.map((r,i)=><li key={i}>{r.improve}</li>)}</ol>
  {rows.map((r,i)=><details key={i}>
   <summary>{i+1}. {r.question}</summary>
   <p>{r.answer}</p>
   <b>{r.strength}</b>
   <p>{labels.map((l,j)=>l+" "+r.scores[j]+"/5").join(" · ")}</p>
  </details>)}
 </>
}
export default function Practice({report,active}){
 const [saved,saveStatus]=useState("")
 async function remember(){
  saveStatus("Saving…")
  try{
   const r=await api.post("/api/interview/career",{action:"summary",mode:round.length===2?"mixed":round[0].kind,role:role||report.title,grades:rows.map(r=>r.scores)})
   if(!r.data.saved)throw Error()
   saveStatus("Saved")
  }catch{saveStatus("Retry saving scores")}
 }
 const [role,setRole]=useState("")
 const [mode,setMode]=useState("mixed"),[round,setRound]=useState(null)
 const [rows,setRows]=useState([]),[answer,setAnswer]=useState("")
 const [busy,setBusy]=useState(false),[error,setError]=useState("")
 const [listening,setListening]=useState(false),mic=useRef(null)
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 useEffect(()=>()=>{if(mic.current){mic.current.abort();mic.current=null}},[])
 useEffect(()=>{if(!active)mic.current?.stop()},[active])
 const kinds=["technical","behavioral"].filter(k=>report[k+"Questions"]?.length)
 const finished=round&&rows.length===round.length*2
 const previous=rows.length%2?rows.at(-1):null
 const item=round?.[Math.floor(rows.length/2)]
 const question=previous?.followUp||item?.question
 function start(){
  const selected=mode==="mixed"?kinds:[mode]
  saveStatus("")
  setRound(selected.map(kind=>{
   const pool=report[kind+"Questions"]
   const index=Math.floor(Math.random()*pool.length)
   return {kind,index,question:pool[index].question}
  }))
  setError("")
 }
 function dictate(){
  if(mic.current)return mic.current.stop()
  setError("")
  const rec=new Speech()
  rec.lang="en-IN"
  rec.onresult=e=>setAnswer(old=>(old+" "+e.results[0][0].transcript).trim().slice(0,3000))
  rec.onerror=()=>setError("Dictation stopped. Check microphone access or type your answer.")
  rec.onend=()=>{mic.current=null;setListening(false)}
  try{rec.start();mic.current=rec;setListening(true)}catch{setError("Dictation unavailable. Type your answer instead.")}
 }
 async function submit(){
  if(!answer.trim()||busy||listening)return
  setBusy(true);setError("")
  try{
   const {data}=await api.post("/api/interview/practice/"+report._id,{
    role,kind:item.kind,index:item.index,answer:answer.trim(),
    previous:previous?{answer:previous.answer,followUp:previous.followUp}:undefined
   },{timeout:60000})
   if(!Array.isArray(data.scores))throw Error()
   setRows([...rows,{question,answer,...data}]);setAnswer("")
  }catch(e){
   setError(e.response?.data?.message||"Could not reach the coach. Your answer is still here. Try again.")
  }finally{setBusy(false)}
 }
 return <main className="interview-content practice" style={active?{}:{display:"none"}}>
  <div className="practice-body">
   <small>Mock interview · {report.title}</small>
   {!round?<><h2>Practice out loud or in writing</h2>
    <p>Each question gets one follow-up based on your answer. See feedback after the last turn.</p>
    {report._id==="quick"&&<label>Target role (optional)<textarea rows="1" value={role} maxLength={100} placeholder="Enter a role for tailored feedback" onChange={e=>setRole(e.target.value)}/><p>Start with general questions here. For personalized questions, choose Mock interview inside a saved plan.</p></label>}
    <label>Interview type
     <select value={mode} onChange={e=>setMode(e.target.value)}>
      <option value="mixed">All available topics · {2*kinds.length} turns</option>
      {kinds.map(k=><option key={k} value={k}>{k==="technical"?"Technical":"Behavioral"} · 2 turns</option>)}
     </select>
    </label>
    <p>Submitted answers go to Gemini for coaching. Avoid private details. This session clears when you leave the plan or refresh.</p>
    <button disabled={!kinds.length} onClick={start}>Start interview</button>
   </>:finished?<><Review rows={rows}/>
    <p>AI feedback is a practice estimate. Check technical claims before relying on them.</p>
    <p>Save the role, date, interview type and average scores to your account. Answers and audio are excluded.</p>
    <button disabled={saved==="Saved"||saved==="Saving…"} onClick={remember}>{saved||"Save scores"}</button> <a href="/?progress=1">My progress</a><p/>
    <button disabled={saved==="Saving…"} onClick={()=>{setRows([]);setRound(null)}}>Practice again</button>
   </>:<>
    <p>Turn {rows.length+1} of {round.length*2} · {item.kind}{previous?" follow-up":""}</p>
    <progress aria-label="Turns completed" max={round.length*2} value={rows.length}/>
    {previous&&<details><summary>Previous exchange</summary><b>{previous.question}</b><p>{previous.answer}</p></details>}
    <h2 aria-live="polite">{question}</h2>
    <textarea disabled={busy} rows="7" aria-label="Your answer" placeholder="Your answer" value={answer} maxLength={3000} onChange={e=>setAnswer(e.target.value)}/>
    <p>{answer.length} / 3000</p>
    {Speech&&<><button className="dictate" disabled={busy} onClick={dictate}>{listening?"Stop listening":"Dictate answer"}</button>
    <p>Optional English dictation may send audio to your browser’s speech service. Review the transcript before submitting.</p></>}
    <button disabled={!answer.trim()||busy||listening} onClick={submit}>{busy?"Reviewing answer…":rows.length+1===round.length*2?"Finish and review":"Submit answer"}</button>
   </>}
   <p role="status">{error}</p>
  </div>
 </main>
}
