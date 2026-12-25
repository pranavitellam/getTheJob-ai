import test from "node:test"
import assert from "node:assert/strict"
import {prepare,score,similarity,chunks,suggest} from "./match.mjs"
test("boundaries and aliases",()=>assert.deepEqual(suggest("JavaScript, C++, ML and K8s."),["JavaScript","C++","Kubernetes","Machine learning"]))
test("arbitrary role, evidence and section boundaries",()=>{
 const p=prepare("WORK EXPERIENCE\n• Patient care 2025\nEducation\nAnatomy\nProjects\nClinical research","patient care,Anatomy,Clinical research,clinical research,Sales")
 const r=score(p,.8)
 assert.deepEqual(r.rows.map(x=>x.value),[26,20,4,4,8])
 assert.equal(r.rows[2].hits[0].line,"• Patient care 2025")
 assert.deepEqual(r.missing,["Sales"])
 assert.equal(r.total,62)
})
test("same requirements, added evidence only changes relevant categories",()=>{
 const run=text=>score(prepare(text,"Python, SQL"),null)
 assert.equal(run("Python").max,75)
 assert.equal(run("Python\nProjects\nSQL").total-run("Python").total,25)
 assert.equal(run("Python\nPython").total,run("Python").total)
})
test("semantic bounds and sampling",()=>{
 assert.equal(similarity([[1,0],[0,1]],[[1,0],[0,-1]]),.5)
 assert.equal(chunks("a ".repeat(5000)+"last").at(-1).endsWith("last"),true)
})
