// Run against a local test database only. Creates one test account and uses Gemini twice.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
const pdf = await readFile(process.argv[2]);
assert.equal(pdf.toString("ascii",0,5),"%PDF-");
const username="qa"+randomUUID().replaceAll("-","");
const credentials={email:username+"@example.org",password:randomUUID()};
let cookie="";
async function request(path,expected,body) {
  const headers={Origin:"http://localhost:5173"};
  if (cookie) headers.Cookie=cookie;
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"]="application/json";
    body=JSON.stringify(body);
  }
  const result=await fetch("http://localhost:3000"+path,{headers,method:body?"POST":"GET",body});
  assert.equal(result.status,expected,path+" returned "+result.status);
  if (result.headers.has("set-cookie")) {
    const value=result.headers.get("set-cookie");
    assert.match(value,/HttpOnly/i);
    cookie=value.split(";")[0];
  }
  console.log(path,expected);
  return result;
}
await request("/health",200);
await request("/api/auth/register",201,{username,...credentials});
await request("/api/auth/get-me",200);
const old=cookie;
await request("/api/auth/logout",200,{});
cookie=old;
await request("/api/auth/get-me",401);
cookie="";
await request("/api/auth/login",200,credentials);
await request("/api/auth/get-me",200);
const form=new FormData();
form.append("jobDescription","Junior JavaScript developer with React, Express and MongoDB experience");
form.append("selfDescription","I work on full stack JavaScript projects.");
form.append("resume",new Blob([pdf],{type:"application/pdf"}),"synthetic.pdf");
const {interviewReport}=await (await request("/api/interview/",201,form)).json();
assert.ok(interviewReport._id && interviewReport.resume.trim());
assert.ok(Number.isFinite(interviewReport.matchScore));
await request("/api/interview/report/"+interviewReport._id,200);
const download=await request("/api/interview/resume/pdf/"+interviewReport._id,200,{});
assert.match(download.headers.get("content-type"),/application\/pdf/);
assert.equal(Buffer.from(await download.arrayBuffer()).toString("ascii",0,5),"%PDF-");
await request("/api/auth/logout",200,{});
