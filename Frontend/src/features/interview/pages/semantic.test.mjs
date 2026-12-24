import assert from "node:assert/strict"
import {metrics,shortlist,rerank,fixtures,cases,evaluate} from "./semantic.mjs"
const relevance={a:3,b:2,c:1}
assert.deepEqual(metrics(["a","b","c"],relevance),[1,1])
assert.deepEqual(metrics([],relevance),[0,0])
assert.ok(metrics(["c","a","b"],relevance)[1]<1)
assert.equal(metrics(["b","x"],relevance)[0],1/3)
const filters={role:"Frontend engineer",place:"India",early:false}
const {selected}=shortlist(fixtures,filters,["React"])
assert.equal(selected[0].title,"Frontend Engineer")
assert.equal(shortlist(fixtures,{...filters,place:"London"},[]).total,0)
assert.deepEqual(shortlist(fixtures,{...filters,early:true},[]).selected.map(j=>j.title).sort(),["Clinical Trial Associate","FP&A Associate"])
assert.equal(rerank(selected.slice(0,2),[[0,1],[1,0],[0,1]])[0].title,selected[1].title)
assert.throws(()=>rerank(selected,[]))
assert.equal(evaluate([...fixtures,...cases].map(()=>[1])).rows.length,8)
console.log("Passed metric, ranking, filter and benchmark checks")

