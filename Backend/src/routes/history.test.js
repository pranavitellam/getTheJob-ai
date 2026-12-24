const {test}=require("node:test")
const assert=require("node:assert/strict")
const {summarize,record}=require("./history")
const day="2026-12-25"
const job={title:"Analyst",location:"Pune",skills:["SQL","SQL"],firstSeen:Date.parse(day),url:"test"}
test("unique mentions, exact observation dates and title-only exclusions",()=>{
 assert.deepEqual(summarize([job,{...job,titleOnly:true,firstSeen:1},{...job,skills:[],firstSeen:1}],day),
 {listings:3,firstSeen:1,sample:1,skills:[["SQL",1]]})
})
test("retries use the same day, empty refreshes do not overwrite data",async()=>{
 const rows=new Map()
 const db={collection:()=>({updateOne:(filter,update,options)=>{
   assert.equal(options.upsert,true)
   rows.set(filter._id,update.$set)
 }})}
 const data={day,count:1,total:2,jobs:[job,{...job,location:"Remote - France"}]}
 await record(db,data)
 await record(db,data)
 await record(db,{...data,jobs:[]})
 assert.equal(rows.size,1)
 const {groups}=rows.get(day)
 assert.deepEqual([groups.world.listings,groups.india.listings,groups.remote.listings],[2,1,1])
})
