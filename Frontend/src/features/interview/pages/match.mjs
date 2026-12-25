const groups="Python|SQL|Java|JavaScript,JS|TypeScript,TS|React,ReactJS,React.js|Node.js,NodeJS|Express.js,ExpressJS|MongoDB|PostgreSQL,Postgres|C++|C#|AWS|Azure|Docker|Kubernetes,k8s|Git|Linux|REST API,REST APIs|Machine learning,ML|NLP,natural language processing|TensorFlow|PyTorch|Excel|Power BI,PowerBI|Tableau|Data analysis|Statistics|Financial modeling|Accounting|Auditing|Sales|SEO|Marketing|Copywriting|Figma|UX,user experience|User research|Product management|Project management|Supply chain|AutoCAD|SolidWorks|MATLAB|ROS,robot operating system|Computer vision|Patient care|Clinical research|Teaching|Recruitment|Communication|Leadership".split("|").map(x=>x.split(","))
const norm=s=>" "+s.toLowerCase().replace(/\.(?![\p{L}\d])/gu," ").replace(/[^\p{L}\p{N}+#.]+/gu," ").trim()+" "
const contains=(s,k)=>s.includes(norm(k))
export function suggest(jd){
 const s=norm(jd)
 return groups.filter(g=>g.some(k=>contains(s,k))).map(g=>g[0])
}
export function prepare(text,terms){
 const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
 const parts={work:[],projects:[],other:[]}
 let section="other",headers=new Set()
 for(const line of lines){
  const h=line.toLowerCase().replace(/:$/,"").trim()
  if(/^(?:(?:relevant|professional|work|industry|research|employment|academic|technical|selected|personal|key|major|related|professional work) )?(?:experience[s]?|employment history|work history|internships?|projects?|portfolio|education|skills|summary|certifications?|awards|publications|languages|interests|achievements|activities|coursework|profile|training)$/.test(h)){
   section=/experience|history|internship/.test(h)?"work":/project|portfolio/.test(h)?"projects":"other"
   headers.add(h)
  }else parts[section].push(line)
 }
 const skills=[...new Set(terms.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean).map(s=>groups.find(g=>g.some(t=>norm(t)===norm(s)))?.[0]||s))]
 const find=rows=>{
  const clean=rows.map(norm)
  return skills.map(name=>{
   const variants=groups.find(g=>g[0]===name)||[name]
   const i=clean.findIndex(s=>variants.some(k=>contains(s,k)))
   return {name,line:rows[i]}
  })
 }
 const checks={"Email address":/\S+@\S+\.\S+/.test(text),"Two distinct section headings":headers.size>=2,"Bullet points":lines.some(l=>/^[-•●▪–*]/.test(l)),"Dated entries":/\b(?:19|20)\d\d\b/.test(text)}
 return {skills:find(lines),work:find(parts.work),projects:find(parts.projects),checks}
}
export function chunks(text){
 const words=text.trim().split(/\s+/)
 const n=Math.ceil(words.length/72)
 return Array.from({length:Math.min(n,12)},(_,i)=>{
  const start=72*(n<=12?i:Math.round(i*(n-1)/11))
  return words.slice(start,start+72).join(" ")
 })
}
export function similarity(job,resume){
 return job.reduce((sum,a)=>sum+Math.min(1,Math.max(0,...resume.map(b=>a.reduce((v,x,i)=>v+x*b[i],0)))),0)/job.length
}
export function score(p,semantic){
 const coverage=(label,key,max)=>{
  const hits=p[key].filter(x=>x.line)
  return {label,max,value:Math.round(max*hits.length/p.skills.length),detail:hits.length+" of "+p.skills.length+" terms found "+(key==="skills"?"anywhere":"under "+key+" headings"),hits}
 }
 const rows=[coverage("Skills","skills",35),{label:"Meaning",max:25,value:semantic==null?null:Math.round(25*semantic),detail:semantic==null?"Language model unavailable. Retry for a full score.":"Average best passage similarity · "+Math.round(100*semantic)+"%"},coverage("Experience","work",15),coverage("Projects","projects",15),{label:"Structure",max:10,value:Math.round(10*Object.values(p.checks).filter(Boolean).length/4),detail:Object.entries(p.checks).map(([name,yes])=>(yes?"✓ ":"Missing ")+name).join(" · ")}]
 return {rows,missing:p.skills.filter(x=>!x.line).map(x=>x.name),total:rows.reduce((sum,r)=>sum+r.value,0),max:semantic==null?75:100}
}
