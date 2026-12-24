// Turns a job posting into structured data: required skills, preferred skills,
// seniority level and minimum years of experience.
const { SKILLS, PREFERRED_HEADING, REQUIRED_HEADING } = require("./taxonomy")

const compiledSkills = SKILLS.map(([id, name, field, source]) => ({ id, name, field, pattern: new RegExp(source, "i") }))
const preferredHeading = new RegExp(PREFERRED_HEADING, "i")
const requiredHeading = new RegExp(REQUIRED_HEADING, "i")
const otherHeading = /about (?:us|the company|the team)|benefits|perks|what we offer|compensation|salary|equal opportunity|our values|why join/i
// Sentence-level hints that only this sentence is optional
const preferredSentence = /\b(?:is a plus|a plus\b|nice[- ]to[- ]have|preferred|bonus|good to have|desirable|ideally|familiarity with .* helpful|is helpful|would be great|advantageous)\b/i

function decodeEntities(text) {
  return text
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"")
    .replace(/&#39;|&#x27;|&rsquo;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
}

// HTML to plain text that keeps line breaks, because headings and bullet points
// tell us which section a skill belongs to.
function htmlToText(html = "") {
  return decodeEntities(String(html))
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n• ")
    .replace(/<\/\s*(?:p|div|li|ul|ol|h[1-6]|tr|section)\s*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim()
}

function findSkillIds(text) {
  const found = []
  for (const skill of compiledSkills) if (skill.pattern.test(text)) found.push(skill.id)
  return found
}

function isHeading(line) {
  if (/^[•*\-–]/.test(line)) return false // bullet points are content, not headings
  const words = line.replace(/[:]/g, " ").trim().split(/\s+/)
  return line.length <= 70 && words.length <= 9 && !/[.;,]$/.test(line.trim())
}

function headingMode(heading) {
  if (preferredHeading.test(heading)) return "preferred"
  if (otherHeading.test(heading)) return "other"
  if (/responsibilit|what you(?:'|’)ll do|the role|your role|day to day/i.test(heading)) return "neutral"
  if (requiredHeading.test(heading)) return "required"
  return null
}

function detectLevel(title) {
  const t = title.toLowerCase()
  if (/\bintern(ship)?\b|\bco-?op\b|apprentice|trainee/.test(t)) return "intern"
  if (/\b(senior|sr\.?|staff|principal|lead|director|head|manager|vp|architect)\b/.test(t)) return "senior"
  if (/new grad|graduate|junior|entry[- ]level|early career|fresher|associate\b|campus|\b(engineer|developer|analyst) (i|1)\b/.test(t)) return "entry"
  if (/\b(ii|2|iii|3)\b/.test(t)) return "mid"
  return "unspecified"
}

// Smallest "N+ years" mentioned in the posting (only plausible values).
function detectYears(text) {
  const matches = [...text.toLowerCase().matchAll(/(\d{1,2})\s*\+?\s*(?:-|–|to)?\s*(?:\d{1,2})?\s*\+?\s*years?(?:'|’)?\s*(?:of\s+)?(?:professional\s+|industry\s+|relevant\s+|hands-on\s+|work\s+)?experience/g)]
  const values = matches.map(m => Number(m[1])).filter(n => n >= 0 && n <= 15)
  return values.length ? Math.min(...values) : null
}

/**
 * @param {string} title
 * @param {string} text plain text with line breaks
 * @returns {{required:string[], preferred:string[], level:string, years:number|null}}
 */
function extractJob(title, text) {
  const lines = text.split(/\n+/).map(l => l.trim()).filter(Boolean)
  let mode = "neutral"
  let hasRequiredSection = false
  const strength = new Map() // skill id -> "required" | "neutral" | "preferred"
  const rank = { preferred: 1, neutral: 2, required: 3 }

  for (let line of lines) {
    // "Bonus: ROS 2 experience" -> heading "Bonus", content "ROS 2 experience"
    const colon = line.indexOf(":")
    const head = colon > 0 && colon < 60 ? line.slice(0, colon) : line
    // A short line such as "Strong C++ skills" is content, unless it ends with a colon.
    const looksLikeContent = head === line && !/:\s*$/.test(line) && findSkillIds(line.toLowerCase()).length > 0
    if (!looksLikeContent && isHeading(head)) {
      const next = headingMode(head)
      if (next) {
        mode = next
        if (next === "required") hasRequiredSection = true
        if (head === line) continue
        line = line.slice(colon + 1)
      }
    }
    if (mode === "other") continue
    for (const sentence of line.split(/(?<=[.;!?])\s+/)) {
      const sentenceMode = preferredSentence.test(sentence) ? "preferred" : mode
      for (const id of findSkillIds(sentence.toLowerCase())) {
        const previous = strength.get(id)
        if (!previous || rank[sentenceMode] > rank[previous]) strength.set(id, sentenceMode)
      }
    }
  }
  // Skills in the title are always central to the role.
  for (const id of findSkillIds(title.toLowerCase())) strength.set(id, "required")

  const required = [], preferred = []
  for (const [id, value] of strength) {
    if (value === "required" || (value === "neutral" && !hasRequiredSection)) required.push(id)
    else preferred.push(id)
  }
  return { required, preferred, level: detectLevel(title), years: detectYears(text) }
}

module.exports = { extractJob, htmlToText, findSkillIds, detectLevel, detectYears }
