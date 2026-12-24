import {search} from "./market.mjs"

export const documents=jobs=>jobs.map(j=>[j.title,...j.skills.slice(0,14)].join(". ").slice(0,350))
const tokens=s=>new Set(s.toLowerCase().match(/[\p{L}\p{N}+#]{3,}/gu)||[])
export function shortlist(jobs,filters,skills){
 const pool=search(jobs,{...filters,role:""}).filter(j=>!/(talent (community|network|pool)|general application)/i.test(j.title))
 const direct=new Map(filters.role.trim()?search(jobs,filters).map(j=>[j.url,j.score]):[])
 const query=tokens(filters.role)
 const words=pool.map(j=>tokens([j.title,...j.skills].join(" ")))
 const counts=new Map()
 for(const row of words)for(const t of row)if(query.has(t))counts.set(t,(counts.get(t)||0)+1)
 const scored=pool.map((j,i)=>{
   let overlap=0
   for(const word of words[i])if(query.has(word))overlap+=Math.log(1+pool.length/counts.get(word))
   const shared=j.skills.filter(s=>skills.includes(s))
   const fit=shared.length/Math.sqrt((j.skills.length+2)*(skills.length+1))
   const relevance=overlap+fit*12+(direct.get(j.url)||0)/10
   return {...j,shared,fit,relevance}
 }).sort((a,b)=>b.relevance-a.relevance)
 const seen=new Map(), selected=[]
 for(const j of scored){
   const key=j.title.toLowerCase()
   if((seen.get(key)||0)>=2)continue
   seen.set(key,(seen.get(key)||0)+1)
   selected.push(j)
   if(selected.length===48)break
 }
 return {total:pool.length,selected}
}
export function rerank(selected,vectors){
 const [query,...rows]=vectors
 if(!query?.length||rows.length!==selected.length)throw Error("Incomplete embeddings")
 const best=selected[0]?.relevance||1
 return selected.map((job,i)=>{
   const similarity=rows[i].reduce((n,x,k)=>n+x*query[k],0)
   if(!Number.isFinite(similarity))throw Error("Invalid embedding")
   return {...job,similarity,hybrid:0.72*similarity+0.16*job.relevance/best+0.12*job.fit}
 }).sort((a,b)=>b.hybrid-a.hybrid)
}
export function metrics(ids,labels,k=3){
 const dcg=grades=>grades.slice(0,k).reduce((n,g,i)=>n+(2**g-1)/Math.log2(i+2),0)
 const grades=ids.slice(0,k).map(id=>labels[id]||0)
 const ideal=dcg(Object.values(labels).sort((a,b)=>b-a))
 return [grades.filter(g=>g>0).length/k,ideal?dcg(grades)/ideal:0]
}
const titles=[
 "Frontend Engineer|React,TypeScript","UI Developer|JavaScript,React","Web Designer|Figma,Typography",
 "Financial Analyst|Budgeting,Forecasting","FP&A Associate|Excel,Budgeting","Accountant|Accounting,Auditing",
 "Talent Acquisition Specialist|Recruiting","Recruiter|Recruiting,Negotiation","HR Coordinator|Employee relations",
 "Data Analyst|SQL,Tableau","Business Intelligence Analyst|Power BI,SQL","Data Engineer|Python,Spark",
 "Supply Chain Planner|Inventory management","Logistics Coordinator|Logistics","Procurement Officer|Procurement",
 "Robotics Engineer|ROS,SLAM","Autonomous Navigation Engineer|Sensor fusion,LiDAR","Embedded Engineer|Embedded systems",
 "Digital Marketing Specialist|SEO,Google Ads","Paid Search Manager|Google Ads","Content Writer|Copywriting",
 "Clinical Research Coordinator|Clinical research","Clinical Trial Associate|Clinical research","Registered Nurse|Patient care"
]
export const fixtures=titles.map((line,url)=>{
 const [title,skills]=line.split("|")
 return {title,skills:skills.split(","),location:"India",url,date:0}
})
export const cases=[
 ["Frontend engineer",[0,1,2]],["Planning budgets and financial forecasts",[3,4,5]],
 ["Recruiter",[7,6,8]],["Data analyst",[9,10,11]],
 ["Managing deliveries and stock levels",[12,13,14]],["Building self-driving robots",[15,16,17]],
 ["Digital marketing",[18,19,20]],["Coordinating medical trials",[21,22,23]]
]
export function evaluate(vectors){
 const rows=cases.map(([role,ids],i)=>{
   const labels=Object.fromEntries(ids.map((id,j)=>[id,3-j]))
   const filters={role,place:"",early:false}
   const baseline=search(fixtures,filters)
   const {selected}=shortlist(fixtures,filters,[])
   const hybrid=rerank(selected,[vectors[i],...selected.map(j=>vectors[cases.length+j.url])])
   return {role,baseline:metrics(baseline.map(j=>j.url),labels),hybrid:metrics(hybrid.map(j=>j.url),labels)}
 })
 const avg=key=>[0,1].map(i=>rows.reduce((n,r)=>n+r[key][i],0)/rows.length)
 return {rows,baseline:avg("baseline"),hybrid:avg("hybrid")}
}
