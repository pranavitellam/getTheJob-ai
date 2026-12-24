const mongoose = require("mongoose")
const boards = {
  "s:Wabtec":"Wabtec","s:VizExperts":"VizExperts","s:phonepelimited":"PhonePe",
  "s:Konecranes":"Konecranes","s:AristaNetworks":"Arista Networks","s:ramboll3":"Ramboll",
  "s:Connectionphase":"Connectionphase","s:WNSGlobalServices144":"WNS","s:DemandMatrix":"DemandMatrix",
  "enterpret":"Enterpret","cloudsek":"CloudSEK","a:composio":"Composio",
  "a:airbound":"Airbound","l:weekdayworks":"Weekday",
  "s:BoschGroup":"Bosch","s:Visa":"Visa","s:WNSGlobalServices":"WNS","s:AccorHotel":"Accor",
  "s:Eurofins":"Eurofins","s:NielsenIQ":"NIQ","s:PublicisGroupe":"Publicis Groupe",
  "s:Freshworks":"Freshworks","s:ServiceNow":"ServiceNow","s:WesternDigital":"Western Digital",
  "s:Experian":"Experian","s:DrReddysLaboratoriesLimited":"Dr Reddy’s","s:IKEA":"IKEA",
  "s:Capgemini":"Capgemini","s:SyngentaGroup":"Syngenta","s:ASSYSTEM":"Assystem",
  "s:PaloAltoNetworks2":"Palo Alto Networks","s:RenesasElectronics":"Renesas","s:Ubisoft2":"Ubisoft",
  "s:ASSAABLOY":"ASSA ABLOY","s:TechnicolorGroup":"Technicolor","s:AveryDennison":"Avery Dennison",
  "s:SopraSteria1":"Sopra Steria","s:HitachiSolutions":"Hitachi Solutions","s:ElectronicArts":"EA",
  "l:dreamsports":"Dream Sports","l:upstox":"Upstox","l:geeksforgeeks":"GeeksforGeeks",
  "l:delhivery":"Delhivery","l:olx":"OLX","l:sentinelone":"SentinelOne","l:agoda":"Agoda",
  "l:uniphore":"Uniphore","l:jumpcloud":"JumpCloud","l:highlevel":"HighLevel",
  "l:hashicorp":"HashiCorp","l:veeva":"Veeva","l:atlan":"Atlan","l:tekion":"Tekion",
  "l:fampay":"Fam","l:quizizz":"Quizizz","l:BrowserStack":"BrowserStack","l:sprinto":"Sprinto",
  "a:postman":"Postman","a:browserstack":"BrowserStack","a:razorpay":"Razorpay","a:rippling":"Rippling",
  "a:whatfix":"Whatfix","a:notion":"Notion","a:zapier":"Zapier","a:openai":"OpenAI",
  "freshworks":"Freshworks","thoughtworks":"Thoughtworks","asapp":"ASAPP","tekion":"Tekion",
  "phonepeindia":"PhonePe","swiggy":"Swiggy","whatfix":"Whatfix","druva":"Druva",
  "coursera":"Coursera","udemy":"Udemy","duolingo":"Duolingo","khanacademy":"Khan Academy",
  "vimeo":"Vimeo","figma":"Figma","doordashusa":"DoorDash",
  "oscar":"Oscar Health","headway":"Headway","springhealth66":"Spring Health","cityblockhealth":"Cityblock Health",
  "affirm":"Affirm","brex":"Brex","revolut":"Revolut","sofi":"SoFi","robinhood":"Robinhood",
  "zeta":"Zeta","datadog":"Datadog","newrelic":"New Relic","confluent":"Confluent",
  "airbnb":"Airbnb","reddit":"Reddit","redis":"Redis","cockroachlabs":"Cockroach Labs",
  "l:Wayground":"Wayground", "l:paytm":"Paytm", "l:meesho":"Meesho", "l:zoox":"Zoox",
  "l:swiggy":"Swiggy", "l:porter":"Porter", "l:atlassian":"Atlassian", "l:jar":"Jar", "l:cred":"CRED",
  "l:appen":"Appen", "l:nium":"Nium", "l:matchgroup":"Match Group",
  "dreamsports":"Dream Sports", "alphasense":"AlphaSense", "hackerrank":"HackerRank", "zscaler":"Zscaler",
  "gleanwork":"Glean", "elastic":"Elastic", "jumptrading":"Jump Trading", "towerresearchcapital":"Tower Research Capital",
  "fieldai":"Field AI", "andurilindustries":"Anduril", "aurorainnovation":"Aurora", "waymo":"Waymo",
  "figureai":"Figure", "skydio":"Skydio", "appliedintuition":"Applied Intuition",
  "symbotic":"Symbotic", "intrinsicrobotics":"Intrinsic", "nuro":"Nuro", "zipline":"Zipline",
  "phonepe":"PhonePe", "razorpaysoftwareprivatelimited":"Razorpay", "postman":"Postman",
  "rubrik":"Rubrik", "stripe":"Stripe", "databricks":"Databricks", "cloudflare":"Cloudflare",
  "mongodb":"MongoDB", "twilio":"Twilio", "grafanalabs":"Grafana Labs", "gitlab":"GitLab",
  "meesho":"Meesho", "groww":"Groww", "coinbase":"Coinbase", "okta":"Okta",
  "a:sarvam":"Sarvam AI", "a:1x":"1X", "a:physicalintelligence":"Physical Intelligence",
  "a:slingshotai":"Slingshot AI", "a:perplexity":"Perplexity", "a:linear":"Linear",
  "a:elevenlabs":"ElevenLabs", "a:replit":"Replit", "a:cohere":"Cohere", "a:deel":"Deel"
}
const topics = [
 ["Recruiting",/recruiting|recruitment|talent acquisition/],["Payroll",/payroll/],["Employee relations",/employee relations/],
 ["Workday",/\bworkday\b/],["Compensation planning",/compensation planning/],["Performance management",/performance management/],
 ["Accounting",/accounting/],["Auditing",/\baudits?\b|auditing/],["Budgeting",/budgeting/],["Forecasting",/forecasting/],
 ["Risk management",/risk management/],["Financial reporting",/financial reporting/],["Taxation",/taxation|tax compliance/],
 ["Negotiation",/negotiat(ion|ing|e)/],["Contracts",/contract management|drafting contracts/],["Procurement",/procurement/],
 ["Supply chain",/supply chain/],["Logistics",/logistics/],["Inventory management",/inventory management/],
 ["Project management",/project management/],["Market research",/market research/],["Pricing",/pricing strategy/],
 ["Prototyping",/prototyping/],["Wireframing",/wirefram/],["Typography",/typography/],["Illustrator",/adobe illustrator/],
 ["Photoshop",/photoshop/],["Copywriting",/copywriting/],["Content strategy",/content strategy/],["Brand strategy",/brand strategy/],
 ["Google Analytics",/google analytics/],["Google Ads",/google ads/],["Social media",/social media/],["CRM",/\bcrm\b/],
 ["Lead generation",/lead generation/],["Customer support",/customer support/],["Account management",/account management/],
 ["Patient care",/patient care/],["Clinical research",/clinical research/],["Medical records",/medical records/],
 ["Teaching",/\bteaching\b/],["Curriculum design",/curriculum (development|design)/],["Lesson planning",/lesson plan/],
 ["AutoCAD",/autocad/],["SolidWorks",/solidworks/],["Manufacturing",/manufacturing/],["Quality assurance",/quality assurance/],
 ["Data analysis",/data analysis/],["Power BI",/power bi/],["A/B testing",/a\/b test/],["Cybersecurity",/cybersecurity|information security/],
 ["ROS",/\bros(?:2| 2)?\b/],["SLAM",/\bslam\b|simultaneous localization/],["Localization",/locali[sz]ation|odometry/],
 ["Sensor fusion",/sensor fusion|kalman/],["Motion planning",/path planning|motion planning|trajectory planning/],
 ["Computer vision",/computer vision|opencv|image processing/],["LiDAR",/lidar/],["Controls",/control systems|control theory|pid control/],
 ["Robotics",/\brobot(?:ic|ics|s)?\b/],["Embedded systems",/embedded|firmware/],["C++",/c\+\+/],
 ["Python",/\bpython\b/],["Linux",/\blinux\b/],["Machine learning",/machine learning|\bml\b/],
 ["Deep learning",/deep learning|pytorch|tensorflow/],["LLMs",/\bllms?\b|large language models?/],
 ["SQL",/\bsql\b|postgres|mysql/],["Spark",/\bspark\b/],["Statistics",/statistic/],["Tableau",/tableau/],
 ["React",/\breact(?:js)?\b/],["Node.js",/\bnode\.?js\b/],["JavaScript",/javascript/],["TypeScript",/typescript/],
 ["Java",/\bjava\b/],["Go",/golang|\bgo programming/],["Rust",/\brust\b/],["Kotlin",/kotlin/],["Swift",/\bswift\b/],
 ["System design",/system design|distributed systems/],["APIs",/\bapis?\b|restful/],["Docker",/docker/],
 ["Kubernetes",/kubernetes|\bk8s\b/],["AWS",/\baws\b/],["Azure",/azure/],["CI/CD",/ci.cd|continuous integration/],
 ["User research",/user research/],["Figma",/figma/],["Product strategy",/product strategy/],["Excel",/microsoft excel|\bexcel\b/],
 ["Salesforce",/salesforce/],["Financial modeling",/financial model/],["SEO",/\bseo\b/]
]
function normalize(j,key){
 const level=key.startsWith("l:")?j.categories?.commitment:j.employmentType
 if(key.startsWith("l:")){
   j={title:j.text,absolute_url:j.hostedUrl,location:{name:[...new Set([j.categories?.location,...(j.categories?.allLocations||[]),j.workplaceType==='remote'?'Remote':''].filter(Boolean))].join(', ')},
     content:[j.descriptionPlain,...(j.lists||[]).map(x=>x.content)].join(" ")}
 }
 const ash=key.startsWith("a:")
 const link=new URL(ash?j.jobUrl:j.absolute_url)
 if(link.protocol!=="https:"||j.isListed===false||!j.title)return null
 const text=(j.title+" "+(j.descriptionPlain||j.content||"")).replace(/&lt;.*?&gt;|<[^>]*>/gi," ").replace(/&amp;/g,"&").toLowerCase()
 const location=ash?[j.location,...(j.secondaryLocations||[]).map(x=>x.location),j.isRemote?"Remote":""].filter(Boolean).join(" · "):j.location?.name
 const date=ash?j.publishedAt:j.updated_at
 return {title:j.title,company:boards[key],location:location||"Location unspecified",url:link.href,
 date:Date.parse(date)||0,published:ash,
 early:/\b(?:internship|intern|apprenticeship)\b/i.test(level||"")||
   (/\b(?:freshers? (?:can apply|welcome)|no (?:prior |previous |work )*experience (?:is )?(?:required|necessary)|0\s*(?:-|\u2013|to)\s*[12] years? (?:of )?(?:work |relevant |professional )*experience)\b/.test(text)
    && !/\b(?:[3-9]|\d{2})\+? years? (?:of )?(?:work |relevant |professional )*experience\b/.test(text)),
 skills:topics.filter(([,regex])=>regex.test(text)).map(([k])=>k)}
}
async function indiaBoard(key){
 const slug=key.slice(2),jobs=[]
 for(let offset=0;offset<1000;){
   const res=await fetch("https://api.smartrecruiters.com/v1/companies/"+slug+"/postings?country=in&limit=100&offset="+offset,{signal:AbortSignal.timeout(9000)})
   if(!res.ok){if(jobs.length)break;throw Error("feed unavailable")}
   const {content,totalFound}=await res.json()
   if(!content?.length)break
   for(const row of content){
     const loc=row.location||{}
     if(!row.id||!row.name||loc.country?.toLowerCase()!=="in")continue
     const job=normalize({title:row.name,absolute_url:"https://jobs.smartrecruiters.com/"+slug+"/"+encodeURIComponent(row.id),
       updated_at:row.releasedDate,location:{name:[loc.city,loc.region,"India",loc.remote?"Remote":""].filter(Boolean).join(", ")}},key)
     jobs.push({...job,published:true,titleOnly:true,early:/entry|intern|graduate/i.test(row.experienceLevel?.name||"")})
   }
   offset+=content.length
   if(offset>=totalFound)break
 }
 return jobs
}
let running,cache
async function refresh(){
 const store=mongoose.connection.collection("public_job_boards")
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10)
 const old=await store.find({},{projection:{day:1,attempt:1,version:1}}).toArray()
 const queue=Object.keys(boards).filter(key=>{
   const prev=old.find(o=>o._id===key)
   return prev?.version!==3 || (prev?.day!==day && now-prev.attempt>1800000)
 })
 async function worker(){
   while(queue.length){
     const key=queue.shift()
     const url=key.startsWith("l:")?"https://api.lever.co/v0/postings/"+key.slice(2)+"?mode=json":
       key.startsWith("a:")?"https://api.ashbyhq.com/posting-api/job-board/"+key.slice(2):
       "https://boards-api.greenhouse.io/v1/boards/"+key+"/jobs?content=true"
     try{
       let jobs
       if(key.startsWith("s:"))jobs=await indiaBoard(key)
       else {
       const res=await fetch(url,{signal:AbortSignal.timeout(15000),redirect:"error"})
       if(!res.ok)throw Error("board unavailable")
       const payload=await res.json()
       const data=Array.isArray(payload)?{jobs:payload}:payload
       if(!Array.isArray(data.jobs))throw Error("invalid feed")
       jobs=data.jobs.flatMap(j=>{try{return normalize(j,key)||[]}catch{return []}})
       }
       const prior=await store.findOne({_id:key})
       const seen=new Map((prior?.jobs||[]).map(j=>[j.url,j.firstSeen||prior.checked]))
       for(const job of jobs)job.firstSeen=seen.get(job.url)||now
       await store.updateOne({_id:key},{$set:{jobs,day,checked:now,attempt:now,version:3}},{upsert:true})
     }catch{
       await store.updateOne({_id:key},{$set:{attempt:now,version:3}},{upsert:true})
     }
   }
 }
 await Promise.all(Array.from({length:3},worker))
 const data=await snapshot(day,now)
 try{await require("./history").record(mongoose.connection,data)}catch(err){console.error("Market snapshot",err.name)}
 return data
}
async function snapshot(day,now){
 const rows=await mongoose.connection.collection("public_job_boards").find({day}).toArray()
 const unique=new Map()
 for(const r of rows)for(const job of r.jobs)unique.set(job.url.split("#")[0],job)
 cache={day,count:rows.length,total:Object.keys(boards).length,checked:Math.min(...rows.map(r=>r.checked)),jobs:[...unique.values()],until:now+1800000,
   unavailable:Object.keys(boards).filter(k=>!rows.some(r=>r._id===k))}
 return cache
}
async function get(wait=false){
 const day=new Date().toISOString().slice(0,10)
 if(cache?.until>Date.now()&&cache.day===day&&!running)return cache
 if(!cache||cache.day!==day)await snapshot(day,Date.now()-1800000)
 if(!running)running=refresh().finally(()=>{running=null})
 if(!wait&&cache.jobs.length){
   running.catch(err=>console.error("Refresh",err.name))
   return {...cache,refreshing:true}
 }
 return running
}
module.exports=async(req,res)=>{
 if(req.path.endsWith("/jobs")&&req.query?.history==="1"){
   return res.json({days:await require("./history").history(mongoose.connection)})
 }
 const {count,total,checked,jobs,refreshing}=await get(req.path.endsWith("refresh"))
 if(req.path.endsWith("refresh")){
   if(process.env.CRON_SECRET && req.get("Authorization")==="Bearer "+process.env.CRON_SECRET)
     await require("./career").digest(jobs,cache.day)
   return res.json({count,total,checked,openings:jobs.length,unavailable:cache.unavailable})
 }
 if(!count)return res.status(503).json({message:"Job boards are unavailable right now."})
 res.json({count,total,checked,jobs,refreshing})
}
module.exports.get=get
