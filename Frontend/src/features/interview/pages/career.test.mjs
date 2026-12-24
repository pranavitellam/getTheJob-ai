import assert from "node:assert/strict"
import {extract,optimize,rank} from "./intelligence.js"
import {alerts} from "./market.mjs"
const skills=["Java","JavaScript","ROS","Go","Python"]
assert.deepEqual(extract("JavaScript going ROS2",skills),["JavaScript","ROS"])
const jobs=[["Python","ROS"],["Python","ROS","SQL"],["Python","Docker"],[]].map((skills,i)=>({skills,title:"Software Engineer",location:"India",firstSeen:i+1}))
const rows=rank(jobs,["Python"],["ROS"])
assert.equal(rows[0].after,100)
assert.equal(rows[3].coverage,null)
const options=[{name:"ROS",hours:5},{name:"Docker",hours:6},{name:"SQL",hours:2}]
assert.deepEqual(optimize(rows,options,7,100),{names:["ROS","SQL"],hours:7,gain:2})
assert.equal(optimize(rows,options,1,75).gain,0)
assert.equal(alerts(jobs,{since:1,role:"software",place:"India",threshold:50,skills:["Python"]}).length,1)
console.log("Ranking, budget and alert assertions passed")
