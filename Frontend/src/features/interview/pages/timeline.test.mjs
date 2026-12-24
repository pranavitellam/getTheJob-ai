import {test} from "node:test"
import assert from "node:assert/strict"
import {timeline} from "./timeline.mjs"
const rows=[{_id:"2026-12-31",groups:{india:{listings:10,sample:4,skills:[["SQL",1]]}}},{_id:"2027-01-02",groups:{india:{listings:0,sample:0,skills:[]}}}]
const series=(metric,skill)=>timeline(rows,"india",3,metric,skill,Date.parse("2027-01-02")).map(x=>x.value)
test("year boundaries preserve gaps and observed zeroes",()=>assert.deepEqual(series("listings"),[10,null,0]))
test("shares use tagged descriptions only",()=>{
 assert.deepEqual(series("share","SQL"),[25,null,null])
 assert.deepEqual(series("share","Python"),[0,null,null])
})
