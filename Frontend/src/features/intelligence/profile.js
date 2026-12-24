// Reads a résumé (or any profile text) with the same skill list the server uses for
// job postings, and keeps the sentence where each skill was found as evidence.

export function compileTaxonomy(taxonomy = []) {
  return taxonomy.map(skill => ({ ...skill, regex: new RegExp(skill.pattern, "i") }))
}

function sentencesOf(text) {
  return text
    .replace(/\r/g, "")
    .split(/\n+|(?<=[.;!?])\s+|\s+[•●▪◦]\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 1)
}

function shorten(sentence, max = 160) {
  return sentence.length > max ? sentence.slice(0, max - 1).trimEnd() + "…" : sentence
}

/**
 * @param {string} text résumé or self-description
 * @param {Array} skills result of compileTaxonomy
 * @returns {{skills: Map<string, string>}} skill id -> evidence sentence
 */
export function buildProfile(text = "", skills = []) {
  const found = new Map()
  for (const sentence of sentencesOf(text)) {
    const lower = sentence.toLowerCase()
    for (const skill of skills) {
      if (!found.has(skill.id) && skill.regex.test(lower)) found.set(skill.id, shorten(sentence))
    }
  }
  return { skills: addImplied(found, skills), taxonomy: skills }
}

// OpenCV implies computer vision, PyTorch implies deep learning, and so on (follows chains).
export function addImplied(found, skills) {
  const byId = new Map(skills.map(s => [s.id, s]))
  const queue = [...found.keys()]
  while (queue.length) {
    const id = queue.shift()
    for (const broader of byId.get(id)?.implies || []) {
      if (found.has(broader) || !byId.has(broader)) continue
      found.set(broader, "Implied by " + byId.get(id).name + ": " + found.get(id))
      queue.push(broader)
    }
  }
  return found
}

// Users can add a skill by hand (for example one written differently in the résumé).
export function withManualSkills(profile, added = [], removed = []) {
  const skills = new Map(profile.skills)
  for (const id of removed) skills.delete(id)
  for (const id of added) if (!skills.has(id)) skills.set(id, "Added by you")
  return { ...profile, skills }
}
