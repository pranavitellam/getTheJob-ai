function summarize(jobs,day){
 const skills=new Map()
 let sample=0,firstSeen=0
 for(const j of jobs){
   if(j.firstSeen&&new Date(j.firstSeen).toISOString().slice(0,10)===day)firstSeen++
   if(j.titleOnly||!j.skills.length||/\b(talent (community|network|pool)|general application|expression of interest|open application)\b/i.test(j.title))continue
   sample++
   for(const s of new Set(j.skills))skills.set(s,(skills.get(s)||0)+1)
 }
 return {listings:jobs.length,firstSeen,sample,skills:[...skills].sort((a,b)=>b[1]-a[1])}
}
async function record(db,{day,jobs,count,total}){
 if(!count||!jobs.length)return
 const {search}=await import("./market.mjs")
 const groups={}
 for(const [key,place] of [["world",""],["india","India"],["remote","Remote"]]){
   const rows=place?search(jobs,{role:"",place,early:false}):jobs
   groups[key]=summarize(rows,day)
 }
 await db.collection("job_market_daily").updateOne({_id:day},{$set:{groups,count,total,updated:Date.now()}},{upsert:true})
}
async function history(db){
 const since=new Date(Date.now()-89*86400000).toISOString().slice(0,10)
 return db.collection("job_market_daily").find({_id:{$gte:since}}).sort({_id:1}).limit(90).toArray()
}
module.exports={record,history,summarize}
