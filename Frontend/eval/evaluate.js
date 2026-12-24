/* global process */
// Offline evaluation of the job ranker.
//
//   node eval/evaluate.js <feed.json> <labels.json>             -> NDCG@10 and P@5 per ranker
//   node eval/evaluate.js <feed.json> <labels.json> --template  -> pool top openings to label
//
// feed.json   : saved response of GET /api/interview/jobs ({ jobs, taxonomy })
// labels.json : [{ "name": "cv-1", "level": "fresher", "resume": "...", "labels": { "<job url>": 0-3 } }]
//               0 = not relevant, 1 = weak, 2 = good, 3 = would apply today. Unlabelled jobs count as 0.
//
// Rankers compared:
//   keyword  - share of résumé words found in the posting (what a simple portal does)
//   tfidf    - TF-IDF cosine between résumé and posting only
//   skills   - required/preferred skill coverage only
//   hybrid   - the full GetTheJob score (skills + similarity + experience level)

import fs from "node:fs"
import { compileTaxonomy, buildProfile } from "../src/features/intelligence/profile.js"
import { rankJobs, buildTextIndex, similarities, tokens, levelFit } from "../src/features/intelligence/match.js"

const [feedPath, labelsPath, flag] = process.argv.slice(2)
if (!feedPath || !labelsPath) {
  console.log("Usage: node eval/evaluate.js <feed.json> <labels.json> [--template]")
  process.exit(1)
}
const feed = JSON.parse(fs.readFileSync(feedPath, "utf8"))
const people = JSON.parse(fs.readFileSync(labelsPath, "utf8"))
const taxonomy = compileTaxonomy(feed.taxonomy)
const names = Object.fromEntries(feed.taxonomy.map(s => [s.id, s.name]))
const jobs = feed.jobs
const index = buildTextIndex(jobs)

const rankers = {
  keyword(person) {
    const words = new Set(tokens(person.resume))
    return jobs.map(job => {
      const jobWords = new Set(tokens(job.title + " " + job.summary))
      let common = 0
      for (const w of jobWords) if (words.has(w)) common++
      return common / (jobWords.size || 1)
    })
  },
  tfidf: person => similarities(index, person.resume),
  skills(person) {
    const have = buildProfile(person.resume, taxonomy).skills
    return jobs.map(job => {
      const req = job.required || [], pref = job.preferred || []
      const r = req.length ? req.filter(id => have.has(id)).length / req.length : 0
      const p = pref.length ? pref.filter(id => have.has(id)).length / pref.length : 0
      return 0.8 * r + 0.2 * p + 0.001 * levelFit(job, person.level)
    })
  },
  hybrid(person) {
    const ranked = rankJobs(jobs, buildProfile(person.resume, taxonomy), { text: person.resume, level: person.level, index, names })
    const byUrl = new Map(ranked.map(j => [j.url, j.match.score]))
    return jobs.map(job => byUrl.get(job.url))
  },
}

const order = scores => scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i)

function ndcg(rankedIdx, gains, k = 10) {
  const dcg = list => list.slice(0, k).reduce((sum, g, i) => sum + (2 ** g - 1) / Math.log2(i + 2), 0)
  const ideal = dcg([...gains].sort((a, b) => b - a))
  return ideal ? dcg(rankedIdx.map(i => gains[i])) / ideal : 0
}
const precision = (rankedIdx, gains, k = 5) => rankedIdx.slice(0, k).filter(i => gains[i] >= 2).length / k

if (flag === "--template") {
  // Pooling: label the union of each ranker's top 15, so no ranker is judged on jobs nobody looked at.
  const out = people.map(person => {
    const pool = new Set()
    for (const fn of Object.values(rankers)) order(fn(person)).slice(0, 15).forEach(i => pool.add(i))
    return { ...person, labels: Object.fromEntries([...pool].map(i => [jobs[i].url, person.labels?.[jobs[i].url] ?? null])),
      toLabel: [...pool].map(i => `${jobs[i].company} | ${jobs[i].title} | ${jobs[i].url}`) }
  })
  console.log(JSON.stringify(out, null, 2))
  process.exit(0)
}

const totals = Object.fromEntries(Object.keys(rankers).map(k => [k, { ndcg: 0, p5: 0 }]))
for (const person of people) {
  const gains = jobs.map(job => person.labels[job.url] ?? 0)
  for (const [name, fn] of Object.entries(rankers)) {
    const idx = order(fn(person))
    totals[name].ndcg += ndcg(idx, gains)
    totals[name].p5 += precision(idx, gains)
  }
}
console.log(`${people.length} profiles × ${jobs.length} openings\n`)
console.log("ranker    NDCG@10   P@5")
for (const [name, t] of Object.entries(totals))
  console.log(name.padEnd(9), (t.ndcg / people.length).toFixed(3).padStart(7), (t.p5 / people.length).toFixed(3).padStart(6))
