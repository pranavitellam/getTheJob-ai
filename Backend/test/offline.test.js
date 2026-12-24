const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

// Run the actual CommonJS handlers without network or application packages.
function load(file, deps, env = {}) {
  const module = {exports:{}};
  const source = fs.readFileSync(path.join(__dirname,"..",file),"utf8");
  vm.runInNewContext(source, {
    module, exports:module.exports, Buffer, URL, console, process:{env},
    require(name) {
      if (name === "node:crypto") return require(name);
      assert.ok(name in deps, name);
      return deps[name];
    }
  }, {filename:file});
  return module.exports;
}

function response() {
  return {
    code:200,
    status(code){ this.code=code; return this },
    json(body){ this.body=body },
    set(headers){ this.headers=headers },
    send(body){ this.body=body },
    cookie(name,value,options){ this.cookieOptions=options },
    clearCookie(name,options){ this.cleared=options }
  };
}

test("database connection rejection propagates to startup", async () => {
  const connect = load("src/config/database.js", {mongoose:{
    set(k,v){assert.equal(k,"bufferCommands");assert.equal(v,false)},
    connection:{on(){}},
    async connect(){throw new Error("offline")}
  }});
  await assert.rejects(connect(), /offline/);
});

test("register, duplicate, wrong password, login, logout and cookie options",async()=>{
  let saved;
  const auth = load("src/controllers/auth.controller.js",{
    "../models/user.model":{
      exists:()=>!!saved,
      create:data=>saved={_id:"1",...data},
      findOne:()=>saved
    },
    "../models/blacklist.model":{create(){}},
    bcryptjs:{hash:p=>"mock"+p,compare:(p,h)=>"mock"+p===h},
    jsonwebtoken:{sign:(data,key,opts)=>{assert.equal(opts.expiresIn,"1d");return "mock"}}
  },{NODE_ENV:"production"});
  const body={username:"Test",email:"qa@example.org",password:"test-only"};
  const res=response();
  await auth.registerUserController({body},res);
  assert.equal(res.code,201);
  assert.equal(res.body.user.password,undefined);
  assert.equal(res.cookieOptions.httpOnly,true);
  assert.equal(res.cookieOptions.secure,true);
  assert.equal(res.cookieOptions.sameSite,"none");
  await auth.registerUserController({body},res);
  assert.equal(res.code,409);
  await auth.loginUserController({body:{...body,password:"bad"}},res);
  assert.equal(res.code,401);
  await auth.loginUserController({body},res);
  assert.equal(res.code,200);
  await auth.logoutUserController({cookies:{token:"mock"}},res);
  assert.equal(res.cleared.path,res.cookieOptions.path);
  assert.equal(res.cleared.sameSite,res.cookieOptions.sameSite);
});

test("PDF input validation, report creation, owner-only PDF response",async()=>{
  let destroyed=false, saved;
  const handlers=load("src/controllers/interview.controller.js",{
    "pdf-parse":{PDFParse:class {
      getText(){return {text:"mock CV"}}
      destroy(){destroyed=true}
    }},
    "../services/ai.service":{
      generateInterviewReport:({resume})=>{assert.equal(resume,"mock CV");return {title:"Developer"}},
      generateResumePdf:()=>Buffer.from("%PDF-mock")
    },
    "../models/interviewReport.model":{
      create:data=>saved=data,
      findOne:query=>query.user===saved.user && query._id==="abc" ? saved : null
    }
  });
  const req={user:{id:"owner"},body:{jobDescription:"Developer"},params:{interviewReportId:"abc"}};
  const res=response();
  for (const file of [undefined,{buffer:Buffer.from("bad")}]) {
    await handlers.generateInterviewReportController({...req,file},res);
    assert.equal(res.code,400);
  }
  await handlers.generateInterviewReportController({...req,file:{buffer:Buffer.from("%PDF-test")}},res);
  assert.equal(res.code,201);
  assert.ok(destroyed);
  assert.equal(saved.user,"owner");
  await handlers.generateResumePdfController({...req,user:{id:"other"}},res);
  assert.equal(res.code,404);
  const pdf=response();
  await handlers.generateResumePdfController(req,pdf);
  assert.equal(pdf.headers["Content-Type"],"application/pdf");
  assert.equal(pdf.body.toString(),"%PDF-mock");
});

test("CORS, database readiness and safe error responses",()=>{
  const stack=[];
  const app={disable(){},use(fn){stack.push(fn)},get(){}};
  const mongoose={connection:{readyState:0}};
  load("src/app.js",{
    express:Object.assign(()=>app,{json:()=>null}),
    cors:opts=>{assert.ok(opts.credentials);assert.equal(opts.origin[0],"https://test.example");return null},
    mongoose,"cookie-parser":()=>null,"./routes/auth.routes":{},"./routes/interview.routes":{},"./routes/tracker.routes":{},"./routes/alerts.routes":{}
  },{CLIENT_URL:"https://test.example/"});
  const res=response();
  stack[0]({get:()=>"https://other.example"},res);
  assert.equal(res.code,403);
  stack[2]({},res);
  assert.equal(res.code,503);
  mongoose.connection.readyState=1;
  let ok=false;
  stack[0]({get:()=>"https://test.example"},res,()=>stack[2]({},res,()=>ok=true));
  assert.ok(ok);
  stack.at(-1)({name:"Error",message:"private",code:11000},{method:"POST",path:"/register"},res);
  assert.equal(res.code,409);
  assert.ok(!res.body.message.includes("private"));
});
