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

const {measure,score}=require("./research")
test("relevance evaluation rejects duplicate ranks and invalid labels",()=>{
 const row={prompt:"Data analyst",urls:Array.from({length:8},(_,i)=>String(i)),labels:[3,2,1,0,0,0,0,0],baseline:[],hybrid:[0,1,2]}
 assert.deepEqual(score(row).semantic,{precision:1,ndcg:1})
 assert.deepEqual(measure([],row.labels),{precision:0,ndcg:0})
 assert.equal(score({...row,hybrid:[0,0,0]}),null)
 assert.equal(score({...row,labels:Array(8).fill(4)}),null)
 assert.equal(score({...row,urls:Array(8).fill("x")}),null)
})

test("feedback replaces a previous rating, visits deduplicate and reviews exclude personal fields",async()=>{
 const records=new Map()
 const jobs=Array.from({length:8},(_,i)=>({title:"Data Analyst",skills:["SQL"],url:"https://example.com/"+i,location:"India"}))
 const db={collection:()=>({updateOne:async({_id},op)=>{
   if(op.$set||!records.has(_id))records.set(_id,op.$set||op.$setOnInsert)
 }})}
 const src=require("node:fs").readFileSync(__dirname+"/research.js","utf8")
 const mod={}
 const market=await import("./market.mjs")
 new Function("module","require","market",src.replace('await import("./market.mjs")','market'))(mod,name=>name==="mongoose"?{connection:db}:{get:async()=>({jobs})},market)
 const send=body=>mod.exports.handle({method:"POST",user:{id:"mock"},body},{json:x=>x,status:code=>({json:()=>code})})
 for(const rating of [1,5]){
   await send({kind:"feedback",tool:"Matches",rating,reason:"Missing roles",resume:"private"})
   await send({kind:"visit",tool:"Matches"})
 }
 assert.equal(records.size,2)
 assert.equal([...records.values()][0].rating,5)
 assert.equal(await send({kind:"feedback",tool:"Matches",rating:9,reason:"Missing roles"}),400)
 const body={kind:"review",prompt:"Data analyst",urls:jobs.map(x=>x.url),labels:[1,2,3,0,0,0,0,0],hybrid:[2,1,0],baseline:[],resume:"private"}
 await send(body)
 assert.equal(records.size,3)
 assert.equal([...records.values()][2].keyword.precision,1)
 assert.equal(JSON.stringify([...records.values()]).includes("private"),false)
 assert.equal(await send({...body,urls:["unknown",...body.urls.slice(1)]}),409)
})
