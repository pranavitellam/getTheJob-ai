// Ranks job openings against a profile and explains every score.
//
// score = 100 × (0.55 × required coverage + 0.15 × preferred coverage
//                + 0.15 × text similarity + 0.15 × experience-level fit)
//
// The skill parts come from structured extraction, so every point of the score can be
// traced to a matched or missing skill. Text similarity (TF-IDF cosine) catches
// related wording the skill list does not cover.

export const WEIGHTS = { required: 0.55, preferred: 0.15, similarity: 0.15, level: 0.15 }
export const BANDS = [
  { min: 70, name: "Strong match" },
  { min: 50, name: "Good match" },
  { min: 0, name: "Stretch" },
]
export const LEVELS = {
  fresher: { label: "Fresher / final year", years: 0 },
  junior: { label: "1–2 years", years: 1.5 },
  experienced: { label: "3+ years", years: 4 },
}

// ---------- Text similarity (TF-IDF) ----------
const STOP = new Set(("a an and are as at be by for from has have in is it its of on or our that the this to we will with you your " +
  "about all also any can do if into more not other such their they who work working team teams role company years experience " +
  "including new using use help build strong ability skills requirements responsibilities").split(" "))

export function tokens(text = "") {
  return (text.toLowerCase().match(/[a-z][a-z0-9+#.]*[a-z0-9+#]|[a-z]/g) || [])
    .filter(t => t.length > 1 && !STOP.has(t))
}

export function buildTextIndex(jobs) {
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

export function similarities(index, text) {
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

// Cosine values for short postings rarely pass 0.35, so we scale that to 1.
const similarityScale = value => Math.min(1, value / 0.35)

// ---------- Experience level ----------
export function levelFit(job, level = "fresher") {
  const years = LEVELS[level]?.years ?? 0
  const byLevel = {
    intern: { fresher: 1, junior: 0.6, experienced: 0.3 },
    entry: { fresher: 1, junior: 0.9, experienced: 0.5 },
    mid: { fresher: 0.35, junior: 0.9, experienced: 1 },
    senior: { fresher: 0, junior: 0.2, experienced: 1 },
  }[job.level]
  if (byLevel) {
    // A posting can say "Engineer" in the title but ask for 5+ years in the text.
    if (job.years != null && job.years - years >= 3) return Math.min(byLevel[level], 0.1)
    return byLevel[level]
  }
  if (job.years == null) return 0.7
  const gap = job.years - years
  return gap <= 0 ? 1 : gap <= 1 ? 0.6 : gap <= 2 ? 0.3 : 0
}

// ---------- Scoring ----------
export function bandOf(score) {
  return BANDS.find(b => score >= b.min).name
}

/** Score from counts, shared by the ranker and the simulator. */
export function scoreFromParts({ matchedRequired, required, matchedPreferred, preferred, similarity, level }) {
  const requiredCoverage = required ? matchedRequired / required : preferred ? matchedPreferred / preferred : similarity
  const preferredCoverage = preferred ? matchedPreferred / preferred : requiredCoverage
  const score = 100 * (WEIGHTS.required * requiredCoverage + WEIGHTS.preferred * preferredCoverage +
    WEIGHTS.similarity * similarity + WEIGHTS.level * level)
  // Senior roles stay visible but never look like a good fit for a fresher.
  return level === 0 ? Math.min(score, 40) : score
}

export function recommend(score, missingRequired, level) {
  if (level === 0) return "Above your experience level"
  if (score >= 70 && missingRequired === 0) return "Apply now"
  if (score >= 50 && missingRequired <= 2) return "Apply and prepare"
  return "Upskill first"
}

/**
 * @param {Array} jobs openings with required/preferred skill ids
 * @param {{skills: Map<string,string>}} profile
 * @param {object} options { text, level, index, names }
 */
export function rankJobs(jobs, profile, { text = "", level = "fresher", index, names = {} } = {}) {
  const textIndex = index || buildTextIndex(jobs)
  const sims = similarities(textIndex, text + " " + [...profile.skills.keys()].map(id => names[id] || id).join(" "))
  return jobs.map((job, i) => {
    const required = job.required || [], preferred = job.preferred || []
    const matchedRequired = required.filter(id => profile.skills.has(id))
    const matchedPreferred = preferred.filter(id => profile.skills.has(id))
    const missingRequired = required.filter(id => !profile.skills.has(id))
    const missingPreferred = preferred.filter(id => !profile.skills.has(id))
    const similarity = similarityScale(sims[i])
    const level_ = levelFit(job, level)
    const score = Math.round(scoreFromParts({
      matchedRequired: matchedRequired.length, required: required.length,
      matchedPreferred: matchedPreferred.length, preferred: preferred.length,
      similarity, level: level_,
    }))
    return {
      ...job,
      match: {
        score, band: bandOf(score),
        recommendation: recommend(score, missingRequired.length, level_),
        matchedRequired, matchedPreferred, missingRequired, missingPreferred,
        similarity, level: level_,
        evidence: Object.fromEntries([...matchedRequired, ...matchedPreferred].map(id => [id, profile.skills.get(id)])),
        thin: required.length + preferred.length < 2,
      },
    }
  }).sort((a, b) => b.match.score - a.match.score || b.date - a.date)
}
