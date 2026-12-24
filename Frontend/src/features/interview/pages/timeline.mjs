export function timeline(days,region,range,metric,skill,now=Date.now()){
 const map=new Map(days.map(d=>[d._id,d]))
 return Array.from({length:range},(_,i)=>{
   const date=new Date(now-(range-i-1)*86400000).toISOString().slice(0,10)
   const day=map.get(date),row=day?.groups[region]
   const value=!row?null:metric==="share"?row.sample?100*(new Map(row.skills).get(skill)||0)/row.sample:null:row[metric]
   return {date,value,row,day}
 })
}
