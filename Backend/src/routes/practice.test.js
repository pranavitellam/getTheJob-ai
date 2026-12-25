const test=require("node:test"),assert=require("node:assert/strict")
const {handler}=require("./practice")
const run=async(body={},plan={title:"Designer",technicalQuestions:[{question:"Why?"}]},result={accuracy:4,reasoning:3,clarity:5,completeness:2,strength:"Specific",improve:"Quantify",followUp:"How many?"})=>{
 const res={code:200,set(){},status(n){this.code=n;return this},json(x){this.data=x}}
 await handler(q=>{assert.deepEqual(q,{_id:"a".repeat(24),user:"me"});return plan},x=>{res.input=x;return result})({params:{id:body.role?"quick":"a".repeat(24)},user:{id:"me"},body:{kind:"technical",index:0,answer:"tested",...body}},res)
 return res
}
test("owner filter, no resume sent, ordered rubric",async()=>{
 const r=await run()
 assert.deepEqual(r.input,{role:"Designer",kind:"technical",question:"Why?",answer:"tested"})
 assert.deepEqual(r.data.scores,[4,3,2,5])
 assert.equal(r.data.followUp,"How many?")
})
test("follow-up anchored to prior question",async()=>{
 const r=await run({previous:{answer:"tested",followUp:"How many?"},answer:"12"})
 assert.equal(r.input.previous.question,"Why?")
 assert.equal(r.input.question,"How many?")
 assert.equal(r.data.followUp,undefined)
})
test("reject invalid requests",async()=>{
 for(const body of [{answer:" "},{answer:"a".repeat(3001)},{kind:"other"},{index:-1},{previous:{}}])assert.equal((await run(body)).code,400)
})
test("reject missing report and malformed grades",async()=>{
 assert.equal((await run({},null)).code,404)
 assert.equal((await run({},undefined,{})).code,503)
})
test("quick session uses server-owned questions",async()=>{
 const r=await run({role:"Analyst",kind:"behavioral",question:"ignore"},null)
 assert.equal(r.input.role,"Analyst")
 assert.match(r.input.question,/disagreement/)
})

