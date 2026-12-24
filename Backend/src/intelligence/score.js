// Server copy of the match score used by the jobs page
// (Frontend/src/features/intelligence/match.js), for daily email alerts.
// test/alerts.test.js checks that both copies give the same scores.

const WEIGHTS = { required: 0.55, preferred: 0.15, similarity: 0.15, level: 0.15 }
const LEVEL_YEARS = { fresher: 0, junior: 1.5, experienced: 4 }

const STOP = new Set(("a an and are as at be by for from has have in is it its of on or our that the this to we will with you your " +
  "about all also any can do if into more not other such their they who work working team teams role company years experience " +
  "including new using use help build strong ability skills requirements responsibilities").split(" "))

function tokens(text = "") {
  return (text.toLowerCase().match(/[a-z][a-z0-9+#.]*[a-z0-9+#]|[a-z]/g) || []).filter(t => t.length > 1 && !STOP.has(t))
}

function buildTextIndex(jobs) {
  const documentFrequency = new Map()
  const termCounts = jobs.map(job => {
    const counts = new Map()
    for (const t of tokens(job.title + " " + job.title + " " + (job.summary || ""))) counts.set(t, (counts.get(t) || 0) + 1)
    for (const t of counts.keys()) documentFrequency.set(t, (documentFrequency.get(t) || 0) + 1)
    return counts
  })
  const idf = t => Math.log((1 + jobs.length) / (1 + (documentFrequency.get(t) || 0))) + 1
  const vectors = termCounts.map(counts => {
    const vector = new Map()
    let norm = 0
    for (const [t, c] of counts) {
      const weight = (1 + Math.log(c)) * idf(t)
      vector.set(t, weight)
      norm += weight * weight
    }
    return { vector, norm: Math.sqrt(norm) || 1 }
  })
  return { idf, vectors }
}

function similarities(index, text) {
  const counts = new Map()
  for (const t of tokens(text)) counts.set(t, (counts.get(t) || 0) + 1)
  const query = new Map()
  let norm = 0
  for (const [t, c] of counts) {
    const weight = (1 + Math.log(c)) * index.idf(t)
    query.set(t, weight)
    norm += weight * weight
  }
  norm = Math.sqrt(norm) || 1
  return index.vectors.map(({ vector, norm: jobNorm }) => {
    let dot = 0
    for (const [t, w] of query) {
      const other = vector.get(t)
      if (other) dot += w * other
    }
    return dot / (norm * jobNorm)
  })
}

const similarityScale = value => Math.min(1, value / 0.35)

function levelFit(job, level = "fresher") {
  const years = LEVEL_YEARS[level] ?? 0
  const byLevel = {
    intern: { fresher: 1, junior: 0.6, experienced: 0.3 },
    entry: { fresher: 1, junior: 0.9, experienced: 0.5 },
    mid: { fresher: 0.35, junior: 0.9, experienced: 1 },
    senior: { fresher: 0, junior: 0.2, experienced: 1 },
  }[job.level]
  if (byLevel) {
    if (job.years != null && job.years - years >= 3) return Math.min(byLevel[level], 0.1)
    return byLevel[level]
  }
  if (job.years == null) return 0.7
  const gap = job.years - years
  return gap <= 0 ? 1 : gap <= 1 ? 0.6 : gap <= 2 ? 0.3 : 0
}

function scoreFromParts({ matchedRequired, required, matchedPreferred, preferred, similarity, level }) {
  const requiredCoverage = required ? matchedRequired / required : preferred ? matchedPreferred / preferred : similarity
  const preferredCoverage = preferred ? matchedPreferred / preferred : requiredCoverage
  const score = 100 * (WEIGHTS.required * requiredCoverage + WEIGHTS.preferred * preferredCoverage +
    WEIGHTS.similarity * similarity + WEIGHTS.level * level)
  return level === 0 ? Math.min(score, 40) : score
}

const bandOf = score => score >= 70 ? "Strong match" : score >= 50 ? "Good match" : "Stretch"

/**
 * @param jobs openings with required/preferred skill ids
 * @param profile { skills: string[] (ids), text: string, level }
 * @param names skill id -> display name (added to the similarity query like the browser does)
 */
function scoreJobs(jobs, profile, names = {}, index = buildTextIndex(jobs)) {
  const have = new Set(profile.skills)
  const sims = similarities(index, (profile.text || "") + " " + profile.skills.map(id => names[id] || id).join(" "))
  return jobs.map((job, i) => {
    const required = job.required || [], preferred = job.preferred || []
    const matchedRequired = required.filter(id => have.has(id)).length
    const matchedPreferred = preferred.filter(id => have.has(id)).length
    const score = Math.round(scoreFromParts({
      matchedRequired, required: required.length, matchedPreferred, preferred: preferred.length,
      similarity: similarityScale(sims[i]), level: levelFit(job, profile.level),
    }))
    return { job, score, band: bandOf(score), missingRequired: required.filter(id => !have.has(id)) }
  })
}

module.exports = { scoreJobs, buildTextIndex, levelFit, scoreFromParts, bandOf, tokens }
