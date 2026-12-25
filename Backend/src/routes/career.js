const db=require("mongoose").connection
const {randomInt,randomUUID}=require("node:crypto")
const User=require("../models/user.model")
const profiles=()=>db.collection("career_profiles")
const rows=()=>db.collection("career_applications")
const configured=()=>Boolean(process.env.RESEND_API_KEY && process.env.ALERT_FROM && process.env.CRON_SECRET)
const stages=["Saved","Applied","Interview","Offer","Closed"]
const text=(s,n=120)=>typeof s==="string"?s.trim().slice(0,n):""
async function mail(owner,subject,body,key){
 const user=await User.findById(owner).select("email")
 if(!user||!configured())return false
 const res=await fetch("https://api.resend.com/emails",{method:"POST",signal:AbortSignal.timeout(8000),
 headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.RESEND_API_KEY,"Idempotency-Key":key},
 body:JSON.stringify({from:process.env.ALERT_FROM,to:[user.email],subject,text:body})})
 return res.ok
}
async function state(owner){
 const p=await profiles().findOne({_id:owner})
 return {sessions:p?.sessions||[],items:await rows().find({owner}).sort({updated:-1}).toArray(),watch:p?.watch||null,email:!!p?.email,available:configured()}
}
async function handle(req,res){
 res.set("Cache-Control","no-store")
 const owner=String(req.user.id)
 if(req.method==="GET")return res.json(await state(owner))
 const body=req.body||{},now=Date.now(),bad=message=>res.status(400).json({message})
 if(body.action==="summary"){
   const session=require("./progress").buildSummary(body)
   if(!session)return bad("Invalid session summary.")
   await profiles().updateOne({_id:owner},{$push:{sessions:{$each:[session],$slice:-50}}},{upsert:true})
   return res.json({saved:true})
 }else if(body.action==="external"){
   const job=require("./progress").external(body)
   if(!job)return bad("Use a company name, role and public HTTPS listing link.")
   const result=await rows().updateOne({_id:owner+"|"+job.url},{$setOnInsert:{...job,owner,stage:"Saved",updated:now}},{upsert:true})
   if(!result.upsertedCount)return bad("You already track this opening.")
 }else if(body.action==="track"){
   const stage=body.stage
   if(!stages.includes(stage)||typeof body.url!=="string"||body.url.length>2000)return bad("Invalid application.")
   const id=owner+"|"+body.url
   const prev=await rows().findOne({_id:id})
   const job=prev||(await require("./jobs").get()).jobs.find(j=>j.url===body.url)
   if(!job)return bad("Opening no longer indexed.")
   const date=text(body.date,10)
   if(date&&!/^\d{4}-\d\d-\d\d$/.test(date))return bad("Check the follow-up date.")
   await rows().updateOne({_id:id},{$set:{owner,stage,date,note:text(body.note,700),version:text(body.version,100),updated:now,
     title:job.title,company:job.company,url:job.url,location:job.location,
     plan:prev?.plan||(/^[a-f0-9]{24}$/.test(body.plan)?body.plan:"")}},{upsert:true})
 }else if(body.action==="watch"){
   const role=text(body.role)
   if(!role)return bad("Enter a role before creating an alert.")
   const watch={role,place:text(body.place),early:body.early===true,threshold:Math.max(0,Math.min(100,Number(body.threshold)||0)),
     skills:Array.isArray(body.skills)?body.skills.slice(0,80).map(s=>text(s,60)):[],since:now}
   await profiles().updateOne({_id:owner},{$set:{watch}},{upsert:true})
 }else if(body.action==="stop"){
   await profiles().updateOne({_id:owner},{$unset:{watch:"",email:"",code:""}})
 }else if(body.action==="disable"){
   await profiles().updateOne({_id:owner},{$unset:{email:"",code:""}})
 }else if(body.action==="request"&&configured()){
   const code=String(randomInt(100000,1000000))
   const result=await profiles().updateOne({_id:owner,watch:{$exists:true},$or:[{sent:{$exists:false}},{sent:{$lt:now-300000}}]},{$set:{sent:now,code,attempts:0}})
   if(!result.modifiedCount)return bad("Save a search first or wait five minutes before retrying.")
   if(!await mail(owner,"Confirm GetTheJob email alerts","Your confirmation code is "+code+". It expires in ten minutes. Ignore this if you did not request it.",randomUUID()))return bad("Email delivery unavailable.")
   return res.json({sent:true})
 }else if(body.action==="confirm"){
   const p=await profiles().findOneAndUpdate({_id:owner,sent:{$gt:now-600000},attempts:{$lt:5},code:{$exists:true}},{$inc:{attempts:1}},{returnDocument:"after"})
   if(!p||p.code!==body.code)return bad("Invalid or expired code.")
   await profiles().updateOne({_id:owner,code:p.code},{$set:{email:true},$unset:{code:""}})
 }else return bad("Unsupported action.")
 res.json(await state(owner))
}
async function digest(jobs,day){
 if(!configured())return
 const {alerts}=await import("./market.mjs")
 for await(const p of profiles().find({email:true,watch:{$exists:true},delivered:{$ne:day}})){
   const matches=alerts(jobs,{...p.watch,since:Math.max(p.watch.since,p.mailedThrough||0)})
   if(!matches.length)continue
   const url=new URL("/?jobs=1",process.env.CLIENT_URL.split(",")[0]).href
   const body=matches.slice(0,10).map(j=>j.company+" — "+j.title+"\n"+j.url).join("\n\n")+"\n\nManage or disable alerts: "+url
   if(await mail(p._id,"GetTheJob: new openings",body,"jobs-"+day+"-"+p._id).catch(()=>false))
     await profiles().updateOne({_id:p._id},{$set:{delivered:day,mailedThrough:Date.now()}})
 }
}
module.exports={handle,digest}
