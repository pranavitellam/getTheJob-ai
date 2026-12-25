const test=require("node:test"),assert=require("node:assert/strict")
const {buildSummary,external}=require("./progress")
test("averages, no transcripts",()=>{
 const s=buildSummary({mode:"technical",grades:[[1,2,3,4],[2,3,4,5]],answer:"private"})
 assert.deepEqual(s.grades,[1.5,2.5,3.5,4.5])
 assert.equal(s.answer,undefined)
})
test("reject partial sessions and invalid grades",()=>{
 for(const grades of [[],[[1,2,3,4],[2,3,4,6]],[[1],[1]]])assert.equal(buildSummary({mode:"technical",grades}),null)
})
test("only accept https listings without credentials",()=>{
 const job=url=>external({url,title:"Developer",company:"Demo"})
 for(const url of ["javascript:alert(1)","https://name@example.org","invalid"])assert.equal(job(url),null)
 assert.equal(job("https://example.org").url,"https://example.org/")
})
