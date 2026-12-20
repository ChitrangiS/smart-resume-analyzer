// Rule-based structure extraction: finds section headings, then pulls out education / experience lines.

const HEADINGS = {
  summary: ["summary", "professional summary", "career summary", "objective", "career objective", "profile", "about me", "about"],
  experience: ["experience", "work experience", "professional experience", "employment", "employment history", "work history", "internships", "internship", "internship experience"],
  education: ["education", "academic background", "academics", "qualifications", "educational qualifications", "academic qualifications"],
  skills: ["skills", "technical skills", "core competencies", "competencies", "technologies", "tech stack", "tools", "key skills", "skills and tools"],
  projects: ["projects", "personal projects", "academic projects", "key projects", "selected projects", "project work"],
  certifications: ["certifications", "certificates", "licenses", "licences", "courses", "certifications and courses"],
  achievements: ["achievements", "awards", "honors", "honours", "accomplishments", "awards and achievements", "achievements and awards"],
};

const PHRASE_TO_SECTION = new Map();
for (const [section, phrases] of Object.entries(HEADINGS)) {
  phrases.forEach((p) => PHRASE_TO_SECTION.set(p, section));
}

const normalizeHeading = (line) =>
  line
    .toLowerCase()
    .replace(/[•·▪●\-–—*:|]+/g, " ")
    .replace(/&|\//g, " and ")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Returns the section key if the line is a heading like "EXPERIENCE", "Skills & Tools:", else null. */
function headingOf(line) {
  if (line.length > 45) return null;
  const norm = normalizeHeading(line);
  if (!norm || norm.split(" ").length > 6) return null;
  if (PHRASE_TO_SECTION.has(norm)) return PHRASE_TO_SECTION.get(norm);
  // "Education and Certifications" -> first part decides, but only if every part is a known heading
  const parts = norm.split(" and ").map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1 && parts.every((p) => PHRASE_TO_SECTION.has(p))) return PHRASE_TO_SECTION.get(parts[0]);
  return null;
}

/** Split resume text into { sectionName: [lines] } using heading lines. */
function splitSections(text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const sections = {};
  let current = null;
  for (const line of lines) {
    const h = headingOf(line);
    if (h) {
      current = h;
      if (!sections[current]) sections[current] = [];
    } else if (current) {
      sections[current].push(line);
    }
  }
  return sections;
}

const SECTION_KEYS = Object.keys(HEADINGS);

function detectSections(text) {
  const found = splitSections(text);
  return Object.fromEntries(SECTION_KEYS.map((k) => [k, k in found]));
}

const DEGREE_RE = /\b(b\.?\s?tech|m\.?\s?tech|b\.?\s?e\.?|m\.?\s?e\.?|b\.?\s?sc|m\.?\s?sc|bca|mca|mba|ph\.?d|bachelor|master|diploma|b\.?\s?com|class (x|xii)|(10|12)th|higher secondary|secondary school)/i;

const trimLine = (l) => l.replace(/^[•·▪●\-–—*\s]+/, "").slice(0, 200);

/**
 * Extract education and experience lines.
 * Education falls back to degree-looking lines anywhere if no Education heading exists.
 */
function extractStructured(text) {
  const sections = splitSections(text);
  let education = (sections.education || []).map(trimLine).slice(0, 6);
  if (education.length === 0) {
    education = text
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length < 200 && DEGREE_RE.test(l))
      .map(trimLine)
      .slice(0, 3);
  }
  const experience = (sections.experience || []).map(trimLine).slice(0, 8);
  return { education, experience };
}

module.exports = { detectSections, extractStructured, splitSections };
