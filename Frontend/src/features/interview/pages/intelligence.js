const alias={
 "ROS":/\bros[12]?\b|robot operating system/,"Computer vision":/\bopencv\b|computer vision/,
 "Machine learning":/\bml\b|machine learning/,"Deep learning":/pytorch|tensorflow|deep learning/,
 "SQL":/\bsql\b|postgres|mysql/,"Node.js":/\bnode\.?js\b/,"Go":/\bgolang\b|\bgo programming\b/,
 "Robotics":/\brobot(ics?|s)?\b/,"System design":/distributed systems|system design/,
 "APIs":/\bapis?\b|restful/,"Kubernetes":/\bk8s\b|kubernetes/,"LLMs":/\bllms?\b|large language models?/,
 "CI/CD":/ci.cd|continuous integration/,"C++":/c\+\+/,"React":/\breact(js)?\b/,"Excel":/microsoft excel|\bexcel\b/
}
export function extract(profile,names){
 const clean=" "+profile.toLowerCase().replace(/[^a-z0-9]+/g," ")+" "
 return names.filter(name=>alias[name]?alias[name].test(profile.toLowerCase()):clean.includes(" "+name.toLowerCase()+" "))
}
export function rank(results,known,added){
 return results.map(j=>{
   const have=j.skills.filter(s=>known.includes(s))
   const missing=j.skills.filter(s=>!known.includes(s))
   const n=j.skills.length
   const coverage=n?Math.floor(100*have.length/n):null
   const after=n?Math.floor(100*(have.length+missing.filter(s=>added.includes(s)).length)/n):null
   return {...j,have,missing,coverage,after}
 })
}
// Aggregate identical skill gaps before enumerating the feasible subsets.
export function optimize(jobs,options,hours,target){
 const groups=new Map()
 for(const j of jobs){
   if(j.coverage===null||j.coverage>=target)continue
   const need=Math.ceil(target*j.skills.length/100)-j.have.length
   const mask=options.reduce((m,o,i)=>j.missing.includes(o.name)?m|(1<<i):m,0)
   if(!mask)continue
   const k=mask+":"+need
   const g=groups.get(k)||{need,mask,count:0}
   g.count++
   groups.set(k,g)
 }
 let best={names:[],hours:0,gain:0}
 for(let m=1;m<(1<<options.length);m++){
   const plan=options.filter((_,i)=>m&(1<<i))
   const cost=plan.reduce((sum,o)=>sum+o.hours,0)
   if(cost>hours)continue
   let gain=0
   for(const g of groups.values()){
     let bits=m&g.mask,n=0
     while(bits){bits&=bits-1;n++}
     if(n>=g.need)gain+=g.count
   }
   if(gain>best.gain||(gain===best.gain&&cost<best.hours))best={names:plan.map(o=>o.name),hours:cost,gain}
 }
 return best
}
