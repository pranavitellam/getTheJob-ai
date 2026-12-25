const prompts=[
 "Frontend engineer","Data analyst","Recruiter","Financial analyst","Robotics engineer","Digital marketing","Supply chain","Clinical research",
 "Product designer","Customer support","Machine learning engineer","Accountant","Backend engineer","Project manager","Business analyst","Sales executive",
 "Planning inventory and deliveries","Designing mobile interfaces","Teaching students","Managing payroll","Building data pipelines","Maintaining cloud infrastructure","Writing advertising copy","Testing software quality",
 "Preparing financial forecasts","Developing Android apps","Hiring new employees","Protecting computer networks","Managing supplier contracts","Building computer vision models","Running marketing campaigns","Coordinating patient care"
]
const tools=["Matches","Semantic search","Career insights","Market trends","My skills","Simulator","Applications","Alerts","GitHub"]
const reasons=["Useful results","Missing roles","Irrelevant results","Slow loading","Difficult to use","Outdated listing"]
function measure(order,labels){
 const dcg=a=>a.slice(0,3).reduce((v,n,i)=>v+(2**n-1)/Math.log2(i+2),0)
 const grades=order.map(i=>labels[i])
 const ideal=dcg([...labels].sort((a,b)=>b-a))
 return {precision:grades.filter(x=>x>0).length/3,ndcg:ideal?dcg(grades)/ideal:0}
}
function score(body){
 const {labels,urls,hybrid,baseline,prompt}=body
 if(!prompts.includes(prompt)||!Array.isArray(urls)||urls.length!==8||new Set(urls).size!==8||
 !urls.every(s=>typeof s==="string"&&s.length<=2000)||!Array.isArray(labels)||labels.length!==8||
 !labels.every(x=>[0,1,2,3].includes(x)))return null
 for(const a of [hybrid,baseline])if(!Array.isArray(a)||a.length>3||new Set(a).size!==a.length||!a.every(i=>Number.isInteger(i)&&i>=0&&i<8))return null
 if(hybrid.length!==3)return null
 return {keyword:measure(baseline,labels),semantic:measure(hybrid,labels)}
}
async function handle(req,res){
 const db=require("mongoose").connection
 const uid=String(req.user.id)
 const records=db.collection("job_research_v1")
 const now=new Date(), day=now.toISOString().slice(0,10)
 const since=new Date(Date.parse(day)-29*86400000)
 const bad=()=>res.status(400).json({message:"Invalid response."})
 if(req.method==="GET"){
   const [stats]=await records.aggregate([
     {$match:{created:{$gte:since}}},
     {$facet:{
       activity:[{$match:{kind:"visit"}},{$group:{_id:"$tool",users:{$addToSet:"$uid"},days:{$sum:1}}},{$project:{users:{$size:"$users"},days:1}}],
       feedback:[{$match:{kind:"feedback"}},{$group:{_id:"$tool",count:{$sum:1},avg:{$avg:"$rating"}}}],
       themes:[{$match:{kind:"feedback"}},{$group:{_id:"$reason",count:{$sum:1}}}],
       review:[{$match:{kind:"review"}},{$group:{_id:null,count:{$sum:1},people:{$addToSet:"$uid"},queries:{$addToSet:"$prompt"},kp:{$avg:"$keyword.precision"},kn:{$avg:"$keyword.ndcg"},hp:{$avg:"$semantic.precision"},hn:{$avg:"$semantic.ndcg"}}},{$project:{count:1,people:{$size:"$people"},queries:{$size:"$queries"},kp:1,kn:1,hp:1,hn:1}}]
     }}
   ]).toArray()
   const done=await records.distinct("prompt",{uid,kind:"review",created:{$gte:since}})
   return res.json({tools,prompts,reasons,done,...stats})
 }
 const body=req.body||{}
 const {kind,tool,rating,reason,prompt,labels,urls}=body
 let data,id
 if(kind==="visit"&&tools.includes(tool)){id=day+tool;data={tool}}
 else if(kind==="feedback"&&tools.includes(tool)&&[1,2,3,4,5].includes(rating)&&reasons.includes(reason)){
   id=tool;data={tool,rating,reason}
 }else if(kind==="review"){
   const scores=score(body)
   if(!scores)return bad()
   const {jobs}=await require("./jobs").get()
   const lookup=new Map(jobs.map(j=>[j.url,j]))
   if(!urls.every(url=>lookup.has(url)))return res.status(409).json({message:"Listings changed. Start a new review."})
   const {search}=await import("./market.mjs")
   const selected=urls.map(url=>lookup.get(url))
   const baseline=search(selected,{role:prompt,early:false,place:""}).slice(0,3).map(j=>urls.indexOf(j.url))
   id=prompt
   data={prompt,labels,baseline,hybrid:body.hybrid,...scores,keyword:measure(baseline,labels),
     listings:selected.map(({url,title,skills})=>({url,title,skills}))}
 }else return bad()
 const _id=uid+"|"+kind+"|"+id
 const entry={kind,uid,created:now,...data}
 await records.updateOne({_id},kind==="visit"?{$setOnInsert:entry}:{$set:entry},{upsert:true})
 res.json({ok:true})
}
module.exports={handle,measure,score}
