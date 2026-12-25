function buildSummary(body){
 const {mode,grades}=body
 const count=mode==="mixed"?4:["technical","behavioral"].includes(mode)?2:0
 if(!count||!Array.isArray(grades)||grades.length!==count||
  grades.some(a=>!Array.isArray(a)||a.length!==4||a.some(n=>!Number.isInteger(n)||n<0||n>5)))return null
 return {date:Date.now(),mode,role:typeof body.role==="string"?body.role.trim().slice(0,100):"",
  grades:grades[0].map((_,i)=>grades.reduce((n,row)=>n+row[i],0)/count)}
}
function external(body){
 try{
  const link=new URL(body.url)
  if(link.protocol!=="https:"||link.username||link.password||link.href.length>1500)return null
  const title=body.title?.trim().slice(0,120),company=body.company?.trim().slice(0,120)
  return title&&company?{title,company,url:link.href,location:""}:null
 }catch{return null}
}
module.exports={buildSummary,external}
