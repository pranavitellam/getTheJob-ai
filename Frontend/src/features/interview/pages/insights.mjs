export function family(title){
 const label=title.replace(/\bfull[- ]?stack\b/gi,"Full Stack").replace(/\bfront[- ]end\b/gi,"Frontend").replace(/\bback[- ]end\b/gi,"Backend").split(/\s[|\u2013\u2014-]\s|[,([]/)[0]
   .replace(/\b(senior|sr|jr|junior|principal|staff|associate|graduate|entry level|trainee)\b\.?/gi," ")
   .replace(/\s+(?:i{1,3}|iv|[1-4]|intern(ship)?)\s*$/i,"")
   .replace(/\s+/g," ").trim()
 return label.length>2?label:title.trim()
}

export function eligible(job){
 return !job.titleOnly && job.skills.length>0 && !/\b(talent (community|pool|network)|general application|expression of interest|open application)\b/i.test(job.title)
}

export function analyze(jobs,known,target=75){
 const groups=new Map(), counts=new Map(), gains=new Map()
 const own=new Set(known)
 let sample=0
 for(const job of jobs){
   const skills=[...new Set(job.skills)]
   if(!eligible(job))continue
   sample++
   const name=family(job.title), key=name.toLowerCase()
   if(!groups.has(key))groups.set(key,{name,jobs:[],hits:0,total:0,shared:new Set()})
   const group=groups.get(key)
   group.jobs.push(job)
   group.total+=skills.length
   let hits=0
   for(const s of skills){
     counts.set(s,(counts.get(s)||0)+1)
     if(own.has(s)){hits++;group.hits++;group.shared.add(s)}
   }
   if(hits>0&&hits*100<target*skills.length&&(hits+1)*100>=target*skills.length)
     for(const s of skills)if(!own.has(s))gains.set(s,(gains.get(s)||0)+1)
 }
 const sorted=m=>[...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
 const roles=[...groups.values()].filter(g=>g.shared.size>=Math.min(2,own.size)&&g.hits)
   .map(g=>({...g,coverage:Math.round(100*g.hits/g.total),score:g.hits/(g.total+5)*Math.log2(1+g.shared.size)}))
   .sort((a,b)=>b.score-a.score||b.jobs.length-a.jobs.length)
 return {sample,roles,demand:sorted(counts),gain:sorted(gains)[0]}
}
