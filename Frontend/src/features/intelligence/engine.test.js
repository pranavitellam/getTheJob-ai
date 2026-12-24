import test from "node:test"
import assert from "node:assert/strict"
import { compileTaxonomy, buildProfile, withManualSkills } from "./profile.js"
import { rankJobs, levelFit, scoreFromParts } from "./match.js"
import { candidateSkills, prepare, countMatches, greedyPath, greedyBudget, exactBudget, subsetOf } from "./simulate.js"

const taxonomy = compileTaxonomy([
  { id: "python", name: "Python", pattern: String.raw`\bpython\b`, hours: 40 },
  { id: "opencv", name: "OpenCV", pattern: "opencv", hours: 15, implies: ["computer_vision"] },
  { id: "computer_vision", name: "Computer vision", pattern: "computer vision", hours: 50, implies: ["ml"] },
  { id: "ml", name: "Machine learning", pattern: String.raw`machine learning|\bml\b`, hours: 80 },
  { id: "ros", name: "ROS", pattern: String.raw`\bros ?2?\b`, hours: 40 },
  { id: "slam", name: "SLAM", pattern: String.raw`\bslam\b`, hours: 50 },
  { id: "cpp", name: "C++", pattern: String.raw`c\+\+`, hours: 80 },
])

const job = (title, required, preferred = [], extra = {}) =>
  ({ title, company: "Test", url: title, date: 0, required, preferred, level: "entry", years: null, summary: title, ...extra })

const resume = "Built a lane detection project in Python with OpenCV.\nCourse project: machine learning for crop images."

test("profile keeps the résumé sentence as evidence", () => {
  const profile = buildProfile(resume, taxonomy)
  assert.deepEqual([...profile.skills.keys()].sort(), ["computer_vision", "ml", "opencv", "python"])
  assert.match(profile.skills.get("computer_vision"), /^Implied by OpenCV/)
  assert.match(profile.skills.get("opencv"), /lane detection/)
  const edited = withManualSkills(profile, ["ros"], ["ml"])
  assert.ok(edited.skills.has("ros") && !edited.skills.has("ml"))
})

test("ranking explains matched and missing skills", () => {
  const profile = buildProfile(resume, taxonomy)
  const ranked = rankJobs([
    job("Vision Engineer", ["python", "opencv"], ["ml"]),
    job("Robotics Engineer", ["python", "ros", "slam", "cpp"]),
    job("Senior Vision Engineer", ["python", "opencv"], [], { level: "senior" }),
  ], profile, { text: resume })
  assert.equal(ranked[0].title, "Vision Engineer")
  assert.equal(ranked[0].match.recommendation, "Apply now")
  assert.deepEqual(ranked[0].match.missingRequired, [])
  const robotics = ranked.find(j => j.title === "Robotics Engineer")
  assert.deepEqual(robotics.match.missingRequired, ["ros", "slam", "cpp"])
  assert.equal(robotics.match.recommendation, "Upskill first")
  const senior = ranked.find(j => j.title.startsWith("Senior"))
  assert.ok(senior.match.score <= 40)
  assert.equal(senior.match.recommendation, "Above your experience level")
})

test("level fit uses years when the title is vague", () => {
  assert.equal(levelFit({ level: "unspecified", years: 0 }, "fresher"), 1)
  assert.equal(levelFit({ level: "unspecified", years: 5 }, "fresher"), 0)
  assert.equal(levelFit({ level: "entry", years: 6 }, "fresher"), 0.1)
})

test("score rises monotonically with each matched required skill", () => {
  let previous = -1
  for (let k = 0; k <= 4; k++) {
    const s = scoreFromParts({ matchedRequired: k, required: 4, matchedPreferred: 0, preferred: 0, similarity: 0.3, level: 1 })
    assert.ok(s > previous)
    previous = s
  }
})

// Random instances: exact search must never lose to greedy, and must equal a
// plain brute force written independently of the bitmask code.
test("exact optimiser matches brute force and beats or ties greedy", () => {
  const ids = ["python", "opencv", "ml", "ros", "slam", "cpp"]
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let round = 0; round < 25; round++) {
    const jobs = Array.from({ length: 40 }, (_, i) => {
      const pick = () => ids.filter(() => random() < 0.35)
      return job("Job " + i, pick(), pick())
    })
    const profile = buildProfile("python", taxonomy)
    const ranked = rankJobs(jobs, profile, { text: "python" })
    const candidates = candidateSkills(ranked)
    const prepared = prepare(ranked, candidates)
    const hours = Object.fromEntries(taxonomy.map(s => [s.id, s.hours]))
    const budget = 100
    const exact = exactBudget(prepared, hours, budget)
    const greedy = greedyBudget(prepared, hours, budget)
    assert.ok(exact.count >= greedy.count)
    assert.ok(exact.hours <= budget && greedy.hours <= budget)

    let brute = 0
    for (let mask = 0; mask < 1 << candidates.length; mask++) {
      const chosen = candidates.filter((_, i) => mask & (1 << i))
      if (chosen.reduce((h, id) => h + hours[id], 0) > budget) continue
      const withSkills = rankJobs(jobs, withManualSkills(profile, chosen), { text: "python" })
      brute = Math.max(brute, withSkills.filter(j => j.match.score >= 50).length)
    }
    assert.equal(exact.count, brute, "round " + round)
    // The bitmask count agrees with a full re-rank for the chosen skills.
    assert.equal(countMatches(prepared, subsetOf(prepared, exact.skills)), brute)
  }
})

test("learning path counts never go down", () => {
  const ranked = rankJobs([
    job("A", ["python", "ros"]), job("B", ["python", "ros", "slam"]), job("C", ["cpp", "ros", "slam"]), job("D", ["python", "opencv"]),
  ], buildProfile(resume, taxonomy), { text: resume })
  const path = greedyPath(prepare(ranked, candidateSkills(ranked)))
  assert.equal(path[0].added, null)
  for (let i = 1; i < path.length; i++) assert.ok(path[i].count > path[i - 1].count)
  assert.equal(path[1].added, "ros")
})
