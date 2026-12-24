const aliases=[
 [/\b(?:sde|swe)[ -]?1\b/g,"software engineer 1"],
 [/\b(?:freshers|fresher)\b/g,"fresher"],[/\bjr\b/g,"junior"],
 [/\bsoftware development engineer\b/g,"software engineer"],[/\bprogrammer\b/g,"software engineer"],
 [/\b(?:internship|interns)\b/g,"intern"],[/\bdata analytics\b/g,"data analyst"],
 [/\b(?:recruiter|recruiters)\b/g,"recruiting"],[/\bdev ops\b/g,"devops"],
 [/\bbombay\b/g,"mumbai"],[/\bmadras\b/g,"chennai"],[/\bcalcutta\b/g,"kolkata"],
 [/\bbangalore\b/g,"bengaluru"],[/\bgurgaon\b/g,"gurugram"],
 [/\bml\b/g,"machine learning"],[/\bai\b/g,"artificial intelligence"],
 [/\b(?:sde|swe)\b/g,"software engineer"],[/\bdeveloper\b/g,"engineer"],
 [/\bhr\b/g,"human resources"],[/\bux\b/g,"user experience"],[/\bui\b/g,"user interface"],
 [/\bqa\b/g,"quality assurance"],[/\bpr\b/g,"public relations"],[/\bbi\b/g,"business intelligence"],
 [/\brn\b/g,"registered nurse"],[/\bfront[- ]end\b/g,"frontend"],[/\bback[- ]end\b/g,"backend"],
 [/\bfull[- ]stack\b/g,"fullstack"],[/\bfinancial\b/g,"finance"],[/\baccountancy\b/g,"accounting"],
 [/\brecruitment\b/g,"recruiting"],[/\btalent acquisition\b/g,"recruiting"],[/\bdesigner\b/g,"design"],
 [/\bengineering\b/g,"engineer"],[/\bmanagement\b/g,"manager"],[/\bmarketing communications\b/g,"marketing communication"]
]
function clean(text){
 let value=text.normalize("NFKC").toLowerCase()
 for(const [pattern,term] of aliases)value=value.replace(pattern,term)
 return value.replace(/[^\p{L}\p{N}+#]+/gu," ").trim()
}
const ignore=new Set("the for in a an of and or with at on advanced junior senior jr sr i ii iii iv entry level new grad graduate experienced fresher".split(" "))
const generic=new Set("engineer manager analyst specialist associate assistant officer intern internship lead head director coordinator executive consultant professional staff principal team services operations technical software business".split(" "))
const entry=/\b(intern|internship|trainee|new grad|graduate|junior|entry level|early careers?|apprentice|new college grad|entrylevel|engineer i|campus|fresher)\b/
const senior=/\b(senior|sr|staff|principal|director|lead|head|vp|manager ii|engineer ii|engineer iii)\b/
const cities=/\b(bengaluru|mumbai|hyderabad|pune|chennai|delhi|gurugram|noida|kolkata|india|ahmedabad|kochi|surat|coimbatore|jaipur|indore|chandigarh|mysuru|mysore|nagpur|thiruvananthapuram|vadodara|bhubaneswar|visakhapatnam|vijayawada|lucknow|navi mumbai|karnataka|maharashtra|telangana|tamil nadu|gujarat|kerala)\b/
const contains=(text,term)=>!!term&&(" "+text+" ").includes(" "+term+" ")
const terms=text=>[...new Set(text.split(" ").filter(w=>w&&!ignore.has(w)))]
const index=new WeakMap()
function prepare(jobs){
 if(index.has(jobs))return index.get(jobs)
 const counts=new Map()
 const rows=jobs.map(job=>{
   const title=clean(job.title),tokens=terms(title)
   for(const w of tokens)counts.set(w,(counts.get(w)||0)+1)
   return {job,title,tokens,location:clean(job.location),skills:job.skills.map(clean)}
 })
 const result={rows,counts}
 index.set(jobs,result)
 return result
}
export function search(jobs,{role,place,early},description=""){
 const normalized=clean(role)
 const q=early?(normalized.replace(/\b(?:freshers?|junior|entry level|new grad|graduate)\b/g," ").replace(/ +/g," ").trim()||normalized):normalized,where=place.split(/[,;|]/).map(clean).filter(Boolean),words=terms(q),profile=clean(description)
 const {rows,counts}=prepare(jobs)
 const weights=words.map(w=>(generic.has(w)?0.35:1)*Math.log(2+jobs.length/(1+(counts.get(w)||0))))
 const sum=weights.reduce((a,b)=>a+b,0)||1
 const results=[]
 for(const {job,title,tokens,location,skills} of rows){
   if(where.length&&!where.some(w=>w==="india"?cities.test(location):location.includes(w)))continue
   if(early&&(!(entry.test(title)||job.early||/\b(?:associate|trainees?|apprenticeship|university grad|graduate trainee|engineer 1|analyst i|analyst 1|campus hire)\b/.test(title))||senior.test(title)))continue
   const direct=contains(title,q)
   const hits=words.filter(w=>tokens.includes(w))
   const overlap=words.reduce((n,w,i)=>n+(tokens.includes(w)?weights[i]:0),0)/sum
   const matching=job.skills.filter((_,i)=>contains(profile,skills[i]))
   const full=words.length>0&&hits.length===words.length
   const specific=hits.some(w=>!generic.has(w))
   const shared=matching.length>=2&&specific
   const related=specific&&((hits.length>=2&&overlap>=0.55)||
     (hits.length===1&&words.length>=2&&skills.includes(hits[0])&&words.filter(w=>!generic.has(w)).length>=2))
   const skill=skills.includes(q)
   const roleSkill=words.some(w=>skills.includes(w))&&hits.some(w=>generic.has(w))
   const similar=(words.length===2&&words.includes("software")&&words.includes("engineer")&&
     /\b(?:(?:frontend|backend|fullstack|android|ios|platform|web) engineer|(?:software(?: development)?|frontend|backend|fullstack|android|ios|web development) (?:intern|trainee|apprentice))\b/.test(title))||
     (q==="data analyst"&&/\b(business intelligence|analytics) (engineer|analyst|specialist)\b/.test(title))
   if(q&&!direct&&!full&&!skill&&!related&&!shared&&!similar&&!roleSkill)continue
   const reason=direct||full?"Title match":skill?"Skill mentioned":shared?"Shared description topics":roleSkill?"Related skill":"Related title"
   const score=(direct?50:0)+overlap*30+(skill?12:0)+Math.min(matching.length,6)*4
   results.push({...job,score,matching,reason:q?reason:""})
 }
 return results.sort((a,b)=>b.score-a.score||b.date-a.date)
}
export function focus(results){
 const frequencies=new Map()
 for(const job of results)for(const skill of new Set(job.skills))frequencies.set(skill,(frequencies.get(skill)||0)+1)
 return [...frequencies].sort((a,b)=>b[1]-a[1])
}
export function alerts(jobs,watch){
 if(!watch)return []
 return search(jobs,watch).filter(j=>j.firstSeen>watch.since && (!watch.threshold || (j.skills.length && 100*j.skills.filter(s=>watch.skills.includes(s)).length>=watch.threshold*j.skills.length)))
}
