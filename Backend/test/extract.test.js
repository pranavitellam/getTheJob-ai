const test = require("node:test")
const assert = require("node:assert/strict")
const { extractJob, htmlToText, detectYears, detectLevel } = require("../src/intelligence/extract")
const { SKILLS } = require("../src/intelligence/taxonomy")

test("every taxonomy pattern compiles and ids are unique", () => {
  const ids = new Set()
  for (const [id, , , pattern, hours] of SKILLS) {
    assert.doesNotThrow(() => new RegExp(pattern, "i"), id)
    assert.ok(!ids.has(id), "duplicate " + id)
    assert.equal(typeof hours, "number")
    ids.add(id)
  }
})

test("synonyms map to one skill", () => {
  for (const text of ["Experience with ROS2", "ROS 2 navigation", "Robot Operating System"])
    assert.deepEqual(extractJob("Engineer", text).required.includes("ros"), true, text)
  assert.ok(extractJob("Engineer", "Strong C++ skills").required.includes("cpp"))
  assert.ok(!extractJob("Engineer", "Strong C++ skills").required.includes("c"))
  assert.ok(!extractJob("Engineer", "You will excel in a fast-paced team").required.includes("excel"))
  assert.ok(!extractJob("Engineer", "JavaScript and TypeScript").required.includes("java"))
})

test("required and preferred sections from a Greenhouse-style HTML posting", () => {
  const html = `&lt;h3&gt;About us&lt;/h3&gt;&lt;p&gt;We build robots with Kubernetes in our cloud.&lt;/p&gt;
  &lt;h3&gt;What you'll do&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;Develop perception pipelines&lt;/li&gt;&lt;/ul&gt;
  &lt;h3&gt;Requirements&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;Strong Python and C++&lt;/li&gt;&lt;li&gt;Experience with ROS 2&lt;/li&gt;
  &lt;li&gt;Knowledge of SLAM is a plus&lt;/li&gt;&lt;li&gt;0-2 years of experience&lt;/li&gt;&lt;/ul&gt;
  &lt;h3&gt;Nice to have&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;LiDAR point cloud processing&lt;/li&gt;&lt;/ul&gt;
  &lt;h3&gt;Benefits&lt;/h3&gt;&lt;p&gt;Free AWS credits&lt;/p&gt;`
  const text = htmlToText(html)
  const job = extractJob("Robotics Software Engineer, New Grad", text)
  for (const id of ["python", "cpp", "ros"]) assert.ok(job.required.includes(id), id)
  for (const id of ["slam", "lidar", "perception"]) assert.ok(job.preferred.includes(id), id)
  assert.ok(!job.required.includes("kubernetes") && !job.preferred.includes("kubernetes"), "about-us section ignored")
  assert.ok(!job.required.includes("aws") && !job.preferred.includes("aws"), "benefits section ignored")
  assert.equal(job.level, "entry")
  assert.equal(job.years, 0)
})

test("bullet lines are content even when short, and inline headings work", () => {
  const job = extractJob("Software Engineer", "Requirements:\n• SQL\n• Communication skills\n• Docker\nBonus: Kafka experience")
  for (const id of ["sql", "docker", "communication"]) assert.ok(job.required.includes(id), id)
  assert.ok(job.preferred.includes("kafka"))
})

test("posting without sections treats skills as required", () => {
  const job = extractJob("Data Analyst", "You will use SQL and Tableau daily. Python is a plus.")
  assert.deepEqual(job.required.sort(), ["sql", "tableau_powerbi"])
  assert.deepEqual(job.preferred, ["python"])
})

test("level and years", () => {
  assert.equal(detectLevel("Senior Backend Engineer"), "senior")
  assert.equal(detectLevel("Software Engineering Intern"), "intern")
  assert.equal(detectLevel("Software Engineer II"), "mid")
  assert.equal(detectLevel("Software Engineer"), "unspecified")
  assert.equal(detectYears("5+ years of professional experience; 3 years of experience with Go"), 3)
  assert.equal(detectYears("Founded 12 years ago"), null)
})

// False positives seen on live postings
test("common words do not trigger unrelated skills", () => {
  const job = extractJob("Analyst", "Basic knowledge of evaluation methods. Fluent in English. You will be embedded in the product team and attend networking events.")
  for (const id of ["vlsi", "financial_modeling", "cfd", "embedded", "networking"])
    assert.ok(!job.required.includes(id) && !job.preferred.includes(id), id)
  assert.ok(extractJob("Engineer", "ASIC verification").required.includes("vlsi"))
  assert.ok(extractJob("Engineer", "Embedded C on STM32").required.includes("embedded"))
})

test("job boards from Greenhouse, Lever and Ashby normalise to one shape", () => {
  const Module = require("node:module")
  const original = Module._load
  Module._load = (request, ...rest) => request === "mongoose" ? {} : original(request, ...rest)
  const { normalize } = require("../src/routes/jobs.js")
  Module._load = original
  const greenhouse = normalize({ title: "Software Engineer, New Grad", absolute_url: "https://example.org/1", location: { name: "Bengaluru" },
    updated_at: "2026-12-01", content: "&lt;h3&gt;Requirements&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;Java and SQL&lt;/li&gt;&lt;/ul&gt;" }, "groww")
  const lever = normalize({ text: "Backend Intern", hostedUrl: "https://example.org/2", categories: { location: "Bangalore" }, createdAt: 1767225600000,
    description: "<p>Join us</p>", lists: [{ text: "Requirements", content: "<li>Go, Python and Kafka</li>" }, { text: "Nice to have", content: "<li>Kubernetes</li>" }] }, "l:cred")
  const ashby = normalize({ title: "ML Engineer", jobUrl: "https://example.org/3", location: "Remote", isRemote: true, publishedAt: "2026-12-02",
    descriptionPlain: "Requirements\n• PyTorch\n• 2+ years of experience" }, "a:sarvam")
  assert.deepEqual(greenhouse.required.sort(), ["java", "sql"])
  assert.equal(greenhouse.level, "entry")
  assert.deepEqual(lever.required.sort(), ["go", "kafka", "python"])
  assert.deepEqual(lever.preferred, ["kubernetes"])
  assert.equal(lever.level, "intern")
  assert.ok(ashby.required.includes("pytorch") && ashby.required.includes("ml"))
  assert.equal(ashby.years, 2)
  for (const job of [greenhouse, lever, ashby]) assert.ok(job.summary && job.date > 0 && job.company)
})
