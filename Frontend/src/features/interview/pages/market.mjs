const clean = text => text.toLowerCase().replace(/bangalore/g,"bengaluru").replace(/gurgaon/g,"gurugram").replace(/\bml\b/g,"machine learning").replace(/\bsde\b/g,"software engineer").replace(/\bdeveloper\b/g,"engineer").replace(/front[- ]end/g,"frontend").replace(/back[- ]end/g,"backend").replace(/full[- ]stack/g,"fullstack").replace(/[^a-z0-9+#]+/g," ").trim()
const robotics = /\b(robotics?|robots|autonomy|autonomous|slam|lidar|motion planning|perception|ros2?|navigation|localization|sensor fusion)\b/
const entry = /\b(intern|internship|trainee|new grad|graduate|junior|entry level|early career|apprentice|engineer i|campus|fresher)\b/
const senior = /\b(senior|sr|staff|principal|director|lead|manager|head|vp)\b/
const cities = /\b(bengaluru|mumbai|hyderabad|pune|chennai|delhi|gurugram|noida|kolkata|india|ahmedabad|kochi|surat)\b/
export function search(jobs,{role,place,early},description=""){
 const q=clean(role), where=clean(place)
 const words=q.split(" ").filter(w=>w&&!/^(the|for|in|a|an|of|and|advanced|junior|senior|i|ii|iii)$/.test(w))
 const robot=robotics.test(q)
 const profile=description.toLowerCase()
 const results=[]
 for(const job of jobs){
   const location=clean(job.location)
   if(where && !(where==="india"?cities.test(location):location.includes(where)))continue
   const title=clean(job.title)
   if(early && (!entry.test(title)||senior.test(title)))continue
   const hits=words.filter(w=>title.split(" ").includes(w))
   const direct=title.includes(q)&&!!q
   const specialty=job.skills.some(s=>clean(s)===q)
   const adjacent=robot && robotics.test(title) && /engineer|research|scientist|intern|technical|developer|controls/.test(title)
   const matching=job.skills.filter(s=>profile.includes(s.toLowerCase()))
   const related=description && matching.length>=2 && hits.length>=1 && hits.some(w=>!["engineer","software","manager","analyst"].includes(w))
   if(q&&!direct&&!specialty&&!adjacent&&!related&&(!words.length||hits.length!==words.length))continue
   if(robot&&!direct&&!adjacent&&!specialty&&!robotics.test(title)&&!related)continue
   const score=(direct?50:0)+hits.length*6+(adjacent?8:0)+matching.length*4
   results.push({...job,score,matching})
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
