const mongoose = require("mongoose")
// Checked 24 Dec 2026. Prefix l: = Lever, a: = Ashby, none = Greenhouse.
// GET /api/interview/jobs/refresh lists boards that stop responding.
const boards = {
  // India-focused employers
  "l:paytm":"Paytm", "l:meesho":"Meesho", "l:porter":"Porter", "l:cred":"CRED", "l:fampay":"FamPay",
  "l:Wayground":"Wayground", "l:nium":"Nium", "l:matchgroup":"Match Group",
  "razorpaysoftwareprivatelimited":"Razorpay", "groww":"Groww", "hackerrank":"HackerRank", "zscaler":"Zscaler",
  "druva":"Druva", "inmobi":"InMobi", "highradius":"HighRadius", "samsara":"Samsara", "purestorage":"Pure Storage",
  "pinterest":"Pinterest", "toast":"Toast", "affirm":"Affirm", "doordashusa":"DoorDash",
  "a:sarvam":"Sarvam AI", "a:atlan":"Atlan", "a:composio":"Composio",
  // Global software and AI
  "alphasense":"AlphaSense", "gleanwork":"Glean", "elastic":"Elastic", "jumptrading":"Jump Trading",
  "towerresearchcapital":"Tower Research Capital", "rubrik":"Rubrik", "stripe":"Stripe", "databricks":"Databricks",
  "cloudflare":"Cloudflare", "mongodb":"MongoDB", "twilio":"Twilio", "grafanalabs":"Grafana Labs", "gitlab":"GitLab",
  "coinbase":"Coinbase", "okta":"Okta",
  "a:openai":"OpenAI", "a:perplexity":"Perplexity", "a:linear":"Linear", "a:elevenlabs":"ElevenLabs",
  "a:replit":"Replit", "a:cohere":"Cohere", "a:slingshotai":"Slingshot AI", "a:sierra":"Sierra",
  // Robotics and autonomy
  "l:zoox":"Zoox", "l:field-ai":"Field AI", "l:waabi":"Waabi", "a:skydio":"Skydio", "a:1x":"1X", "a:wayve":"Wayve",
  "a:physicalintelligence":"Physical Intelligence", "andurilindustries":"Anduril", "waymo":"Waymo", "figureai":"Figure",
  "intrinsicrobotics":"Intrinsic", "nuro":"Nuro", "flyzipline":"Zipline", "agilityrobotics":"Agility Robotics",
  "kodiak":"Kodiak", "motional":"Motional"
}
const { extractJob, htmlToText } = require("../intelligence/extract")
const { SKILLS, IMPLIES } = require("../intelligence/taxonomy")
const skillName = Object.fromEntries(SKILLS.map(([id, name]) => [id, name]))
// Bump when the stored job shape changes so same-day caches are rebuilt.
const SCHEMA = 2
// Sent to the browser so résumé skills are read with the same list as job skills.
const taxonomy = SKILLS.map(([id, name, field, pattern, hours]) => ({ id, name, field, pattern, hours, implies: IMPLIES[id] || [] }))

function postingText(j, key) {
  if (key.startsWith("l:")) {
    const lists = (j.lists || []).map(list => list.text + "\n" + htmlToText(list.content))
    return [htmlToText(j.description) || j.descriptionPlain || "", ...lists, j.additionalPlain || ""].join("\n")
  }
  if (key.startsWith("a:")) return j.descriptionHtml ? htmlToText(j.descriptionHtml) : (j.descriptionPlain || "")
  return htmlToText(j.content || "")
}

function normalize(j,key){
 const lever=key.startsWith("l:"), ash=key.startsWith("a:")
 const title=lever?j.text:j.title
 const url=lever?j.hostedUrl:ash?j.jobUrl:j.absolute_url
 if(!url||!title||j.isListed===false)return null
 const link=new URL(url)
 if(link.protocol!=="https:")return null
 const text=postingText(j,key)
 const location=lever?j.categories?.location:ash?[j.location,...(j.secondaryLocations||[]).map(x=>x.location),j.isRemote?"Remote":""].filter(Boolean).join(" · "):j.location?.name
 const date=lever?j.createdAt:ash?j.publishedAt:j.updated_at
 const {required,preferred,level,years}=extractJob(title,text)
 return {title,company:boards[key],location:location||"Location unspecified",url:link.href,
  date:(typeof date==="number"?date:Date.parse(date))||0,published:ash||lever,
  required,preferred,level,years,
  // Short plain-text summary for text similarity, kept small to fit board documents
  summary:text.replace(/\s+/g," ").slice(0,900),
  skills:[...required,...preferred].map(id=>skillName[id])}
}
let running,cache
async function refresh(){
 const store=mongoose.connection.collection("public_job_boards")
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10)
 const old=await store.find({},{projection:{day:1,attempt:1,schema:1}}).toArray()
 const queue=Object.keys(boards).filter(key=>{
   const prev=old.find(o=>o._id===key)
   const stale=prev?.day!==day || prev?.schema!==SCHEMA
   return stale && (!prev || prev.schema!==SCHEMA || now-prev.attempt>1800000)
 })
 async function worker(){
   while(queue.length){
     const key=queue.shift()
     const url=key.startsWith("l:")?"https://api.lever.co/v0/postings/"+key.slice(2)+"?mode=json":
       key.startsWith("a:")?"https://api.ashbyhq.com/posting-api/job-board/"+key.slice(2):
       "https://boards-api.greenhouse.io/v1/boards/"+key+"/jobs?content=true"
     try{
       const res=await fetch(url,{signal:AbortSignal.timeout(10000),redirect:"error"})
       if(!res.ok)throw Error("board unavailable")
       const payload=await res.json()
       const data=Array.isArray(payload)?{jobs:payload}:payload
       if(!Array.isArray(data.jobs))throw Error("invalid feed")
       const jobs=data.jobs.flatMap(j=>{try{return normalize(j,key)||[]}catch{return []}})
       await store.updateOne({_id:key},{$set:{jobs,day,schema:SCHEMA,checked:now,attempt:now}},{upsert:true})
     }catch{
       await store.updateOne({_id:key},{$set:{attempt:now}},{upsert:true})
     }
   }
 }
 await Promise.all(Array.from({length:4},worker))
 const rows=await store.find({day,schema:SCHEMA}).toArray()
 const unique=new Map()
 for(const r of rows)for(const job of r.jobs)unique.set(job.url,job)
 cache={day,count:rows.length,total:Object.keys(boards).length,checked:Math.min(...rows.map(r=>r.checked)),jobs:[...unique.values()],until:now+1800000,
   unavailable:Object.keys(boards).filter(k=>!rows.some(r=>r._id===k))}
 return cache
}
async function get(){
 if(cache?.until>Date.now()&&cache.day===new Date().toISOString().slice(0,10))return cache
 if(!running)running=refresh().finally(()=>{running=null})
 return running
}
module.exports=async(req,res)=>{
 const {count,total,checked,jobs}=await get()
 if(req.path.endsWith("refresh"))return res.json({count,total,checked,openings:jobs.length,unavailable:cache.unavailable})
 if(!count)return res.status(503).json({message:"Job boards are unavailable right now."})
 res.json({count,total,checked,jobs,taxonomy})
}
module.exports.normalize=normalize
module.exports.getFeed=get
