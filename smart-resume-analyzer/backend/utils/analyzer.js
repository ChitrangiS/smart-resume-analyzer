const skillsDataset = require("../data/skillsDataset");
const { findSkills, textHasSkill } = require("./skillMatcher");
const { detectSections, extractStructured } = require("./resumeParser");

const WEIGHTS = { core: 0.6, advanced: 0.3, soft: 0.1 };

const STOP_WORDS = new Set(
  ("a an the and or but in on at to for of with by from as is was are were be been being have has had do does did " +
    "will would could should may might can it its this that these those i me my we our you your he she they them their " +
    "what which who when where why how all each every more most other some such no not only own same so than too very " +
    "just also over into using used use worked work team projects project experience skills").split(" ")
);

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9#+.\s/-]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^[.\-/]+|[.\-/]+$/g, ""))
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

function getWordFrequency(text, limit = 20) {
  const freq = {};
  tokenize(text).forEach((t) => (freq[t] = (freq[t] || 0) + 1));
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }));
}

/**
 * Role match score = weighted share of the role's skills found in the resume.
 * core 60% + advanced 30% + soft 10%. It is a keyword-overlap estimate, NOT a real ATS score.
 */
function scoreForRole(resumeText, roleKey) {
  const role = skillsDataset[roleKey];
  if (!role) throw new Error(`Unknown role: ${roleKey}`);

  const groups = { core: role.coreSkills, advanced: role.advancedSkills, soft: role.softSkills };
  const breakdown = {};
  const found = [];
  const missing = [];
  let score = 0;

  for (const [name, skills] of Object.entries(groups)) {
    const matched = skills.filter((s) => textHasSkill(resumeText, s));
    breakdown[name] = { matched: matched.length, total: skills.length, weight: `${WEIGHTS[name] * 100}%` };
    score += (matched.length / skills.length) * WEIGHTS[name];
    skills.forEach((s) => {
      const list = matched.includes(s) ? found : missing;
      if (!list.includes(s)) list.push(s); // some skills appear in two groups (e.g. graphql)
    });
  }
  return { score: Math.round(score * 100), breakdown, found, missing, total: found.length + missing.length };
}

function generateSuggestions({ resumeText, roleKey, score, missing, sections, wordCount }) {
  const role = skillsDataset[roleKey];
  const out = [];
  const add = (priority, category, message) => out.push({ priority, category, message });

  if (score < 40) add("high", "Role match", `Your ${role.title} match score is low (${score}%). Add the skills you genuinely have that this role uses.`);
  else if (score < 65) add("medium", "Role match", `Your ${role.title} match score is ${score}%. Check the missing skills and add the ones you have used.`);
  else add("low", "Role match", `Your ${role.title} match score is ${score}%. Keep tailoring your skills to each job description.`);

  const missingCore = missing.filter((s) => role.coreSkills.includes(s));
  if (missingCore.length) {
    add("high", "Core skills", `${missingCore.length} core skill(s) not found: ${missingCore.slice(0, 5).join(", ")}${missingCore.length > 5 ? ", …" : ""}. Add them only if you have real experience with them.`);
  }

  if (!sections.summary) add("medium", "Missing section", "Add a short Summary or Objective at the top of your resume.");
  if (!sections.experience) add("medium", "Missing section", "Add an Experience or Internships section. If you have none, highlight projects instead.");
  if (!sections.education) add("high", "Missing section", "Add an Education section with your degree, institution and year.");
  if (!sections.skills) add("medium", "Missing section", "Add a dedicated Skills section so your technologies are easy to find.");
  if (!sections.projects) add("medium", "Missing section", "Add a Projects section listing what you built and the tech stack used.");
  if (!sections.certifications) add("low", "Certifications", "Consider adding relevant certifications or courses if you have any.");

  if (wordCount < 200) add("high", "Length", "Your resume looks very short. Aim for roughly 300–700 words for a fresher resume.");
  else if (wordCount > 1200) add("medium", "Length", "Your resume may be too long. Aim for 1–2 pages.");

  if (!/\d+\s?%|\b\d{2,}\+?\s+(users|requests|clients|projects|records|students|endpoints|apis?)\b|\$\s?\d+|\b\d+x\b/i.test(resumeText)) {
    add("medium", "Impact", 'Add numbers where you honestly can, e.g. "reduced response time by 40%".');
  }
  const verbs = ["led", "built", "developed", "designed", "implemented", "optimized", "optimised", "delivered", "launched", "managed", "created", "architected", "scaled"];
  if (!verbs.some((v) => new RegExp(`\\b${v}\\b`, "i").test(resumeText))) {
    add("low", "Language", "Start bullet points with strong action verbs such as Built, Designed or Optimized.");
  }

  const order = { high: 0, medium: 1, low: 2 };
  return out.sort((a, b) => order[a.priority] - order[b.priority]);
}

function analyzeResume(resumeText, roleKey) {
  const role = scoreForRole(resumeText, roleKey);
  const sections = detectSections(resumeText);
  const { education, experience } = extractStructured(resumeText);
  const wordCount = resumeText.split(/\s+/).filter(Boolean).length;

  return {
    role: skillsDataset[roleKey].title,
    roleKey,
    matchScore: role.score,
    scoreBreakdown: role.breakdown,
    foundSkills: role.found,
    missingSkills: role.missing,
    totalRoleSkills: role.total,
    detectedSkills: findSkills(resumeText),
    education,
    experience,
    sections,
    suggestions: generateSuggestions({ resumeText, roleKey, score: role.score, missing: role.missing, sections, wordCount }),
    wordFrequency: getWordFrequency(resumeText),
    wordCount,
    characterCount: resumeText.length,
  };
}

module.exports = { analyzeResume, scoreForRole, getWordFrequency };
