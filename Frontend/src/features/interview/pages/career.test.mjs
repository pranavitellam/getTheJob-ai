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
import {search} from "./market.mjs"
const cases=[["HR analyst","Human Resources Analyst"],["finance analyst","Financial Analyst"],["UI designer","User Interface Designer"],["nurse","Registered Nurse"],["biology teacher","Biology Teacher"],["civil engineer","Senior Civil Engineer"],["mobile robotics","Robotics Engineer"],["SEO","Marketing Specialist"],["QA tester","Quality Assurance Tester"],["supply chain","Supply Chain Coordinator"],["product manager","Product Manager"],["Java","Java Engineer"]]
const listings=cases.map(([,title])=>({title,location:"Bengaluru",skills:title==="Robotics Engineer"?["Robotics"]:title==="Marketing Specialist"?["SEO"]:[]}))
listings.push({title:"JavaScript Engineer",location:"Bangalore",skills:[]})
for(const [role,title] of cases)assert.deepEqual(search(listings,{role,place:"Bangalore"}).map(j=>j.title),[title],role)
console.log("12 role matching assertions passed")
const extra=[{title:"Backend Developer",location:"Pune",skills:["Java"]},{title:"Software Development Engineer",location:"Mumbai",skills:[]},{title:"Graduate Engineer",location:"Ahmedabad",skills:["Java"],early:true}]
assert.equal(search(extra,{role:"Software Engineer",place:"Bangalore, Pune"}).length,1)
assert.equal(search(extra,{role:"Software Engineer",place:"India"}).length,2)
assert.equal(search(extra,{role:"Java developer",place:"India",early:true}).length,1)
console.log("Multiple locations, related titles and graduate results passed")
