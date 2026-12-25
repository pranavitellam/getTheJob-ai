const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs")
const stub={describe(){return this},parse(x){return x},shape:{},safeParse(){return {success:false}}}
const z=new Proxy({},{get:()=>()=>stub})
for(const status of [500,429,200]){
 test("report stream "+status,async()=>{
  let calls=0
  const models={generateContentStream:async function*(){if(status!==200)throw Object.assign(Error(),{status});yield {text:'{"title":"stream"}'}},generateContent:async()=>{calls++;return {text:'{"title":"retry"}'}}}
  const context={module:{},process:{env:{GOOGLE_GENAI_API_KEY:"fake"}},require:()=>({z,zodToJsonSchema:()=>({}),GoogleGenAI:class{models=models}})}
  vm.runInNewContext(fs.readFileSync(__dirname+"/ai.service.js","utf8"),context)
  const result=context.module.exports.generateInterviewReport({preview:()=>{}})
  if(status===429)await assert.rejects(result)
  else assert.equal((await result).title,status===500?"retry":"stream")
  assert.equal(calls,status===500?1:0)
 })
}
