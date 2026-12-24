// What-if career simulator.
//
// Question: "If I learn these skills, how many openings become a good match?"
// Adding skills is not additive (a job may need ROS and C++ together), so choosing
// skills under a time budget is a budgeted maximum-coverage problem.
// We solve it two ways and compare:
//   - exact: try every subset of the top candidate skills (2^12 = 4096 subsets)
//   - greedy: repeatedly add the skill with the best new-matches-per-hour
// Each job's candidate skills are stored as bitmasks, so one subset is scored with a
// few bit operations per job.

import { scoreFromParts } from "./match.js"

export const MAX_CANDIDATES = 12
export const GOOD_FIT = 50 // same cut-off as the "Good match" band

function popcount(x) {
  let n = 0
  while (x) { x &= x - 1; n++ }
  return n
}

/** Missing skills that appear most often in the given openings. */
export function candidateSkills(rankedJobs, limit = MAX_CANDIDATES) {
  const weight = new Map()
  for (const job of rankedJobs) {
    if (job.match.level === 0) continue // learning a skill will not fix a seniority gap
    for (const id of job.match.missingRequired) weight.set(id, (weight.get(id) || 0) + 1)
    for (const id of job.match.missingPreferred) weight.set(id, (weight.get(id) || 0) + 0.4)
  }
  return [...weight].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id)
}

/** Pre-computes everything that does not depend on the chosen subset. */
export function prepare(rankedJobs, candidates) {
  const bit = new Map(candidates.map((id, i) => [id, 1 << i]))
  const mask = ids => ids.reduce((m, id) => m | (bit.get(id) || 0), 0)
  const all = rankedJobs.map(job => ({
      required: (job.required || []).length,
      preferred: (job.preferred || []).length,
      baseRequired: job.match.matchedRequired.length,
      basePreferred: job.match.matchedPreferred.length,
      requiredMask: mask(job.match.missingRequired),
      preferredMask: mask(job.match.missingPreferred),
      similarity: job.match.similarity,
      level: job.match.level,
  }))
  // Jobs that no candidate skill can change are counted once, not for every subset.
  const fixed = all.filter(j => !j.requiredMask && !j.preferredMask)
  return {
    candidates,
    jobs: all.filter(j => j.requiredMask || j.preferredMask),
    fixedCount: threshold => fixed.filter(j => Math.round(scoreFromParts({
      matchedRequired: j.baseRequired, required: j.required, matchedPreferred: j.basePreferred,
      preferred: j.preferred, similarity: j.similarity, level: j.level })) >= threshold).length,
  }
}

/** Number of openings at or above the threshold if the user also knows `subset`. */
export function countMatches(prepared, subset, threshold = GOOD_FIT) {
  prepared.fixedCache ??= {}
  let count = prepared.fixedCache[threshold] ??= prepared.fixedCount(threshold)
  for (const j of prepared.jobs) {
    const score = scoreFromParts({
      matchedRequired: j.baseRequired + popcount(j.requiredMask & subset), required: j.required,
      matchedPreferred: j.basePreferred + popcount(j.preferredMask & subset), preferred: j.preferred,
      similarity: j.similarity, level: j.level,
    })
    if (Math.round(score) >= threshold) count++
  }
  return count
}

export const subsetOf = (prepared, ids) =>
  ids.reduce((m, id) => { const i = prepared.candidates.indexOf(id); return i < 0 ? m : m | (1 << i) }, 0)

export const idsOf = (prepared, subset) => prepared.candidates.filter((_, i) => subset & (1 << i))

const hoursOf = (prepared, subset, hours) => idsOf(prepared, subset).reduce((sum, id) => sum + (hours[id] || 0), 0)

/** Learning path: add one skill at a time, always the one that unlocks the most openings. */
export function greedyPath(prepared, steps = 4, threshold = GOOD_FIT) {
  let subset = 0
  const path = [{ added: null, skills: [], count: countMatches(prepared, 0, threshold) }]
  for (let step = 0; step < steps; step++) {
    let best = null
    prepared.candidates.forEach((id, i) => {
      if (subset & (1 << i)) return
      const count = countMatches(prepared, subset | (1 << i), threshold)
      if (!best || count > best.count) best = { id, i, count }
    })
    if (!best || best.count <= path.at(-1).count) break
    subset |= 1 << best.i
    path.push({ added: best.id, skills: idsOf(prepared, subset), count: best.count })
  }
  return path
}

/** Greedy under a time budget: best new matches per hour that still fits. */
export function greedyBudget(prepared, hours, budget, threshold = GOOD_FIT) {
  let subset = 0, used = 0, current = countMatches(prepared, 0, threshold)
  for (;;) {
    let best = null
    prepared.candidates.forEach((id, i) => {
      const cost = hours[id] || 0
      if (subset & (1 << i) || used + cost > budget) return
      const gain = countMatches(prepared, subset | (1 << i), threshold) - current
      const value = gain / Math.max(cost, 1)
      if (gain > 0 && (!best || value > best.value)) best = { i, cost, gain, value }
    })
    if (!best) break
    subset |= 1 << best.i
    used += best.cost
    current += best.gain
  }
  return { skills: idsOf(prepared, subset), hours: used, count: current }
}

/** Exact optimum under a time budget by checking every subset. */
export function exactBudget(prepared, hours, budget, threshold = GOOD_FIT) {
  const n = prepared.candidates.length
  let best = { subset: 0, count: countMatches(prepared, 0, threshold), hours: 0 }
  for (let subset = 1; subset < 1 << n; subset++) {
    const cost = hoursOf(prepared, subset, hours)
    if (cost > budget) continue
    const count = countMatches(prepared, subset, threshold)
    if (count > best.count || (count === best.count && cost < best.hours)) best = { subset, count, hours: cost }
  }
  return { skills: idsOf(prepared, best.subset), hours: best.hours, count: best.count }
}
