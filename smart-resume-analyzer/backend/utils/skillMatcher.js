const skillsDataset = require("../data/skillsDataset");
const aliases = require("../data/skillAliases");

// Every skill that appears in any role = the app's skill vocabulary.
const ALL_SKILLS = [
  ...new Set(
    Object.values(skillsDataset).flatMap((r) => [...r.coreSkills, ...r.advancedSkills, ...r.softSkills])
  ),
];

// "r" and "go" are also normal English text, so they only match in their proper-case form
// ("R", "Go") and when not glued to other characters (e.g. "R&D", "go-to-market").
const STRICT_CASE_SKILLS = { r: "R", go: "Go" };

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

function buildRegex(skill) {
  if (STRICT_CASE_SKILLS[skill]) {
    const word = STRICT_CASE_SKILLS[skill];
    return new RegExp(`(?<![A-Za-z0-9+#&./-])${word}(?![A-Za-z0-9+#&/-]|\\.[A-Za-z0-9])`);
  }
  const forms = [skill, ...(aliases[skill] || [])].map(escapeRegex).join("|");
  // Not preceded/followed by letters, digits, + or # (so "java" != "javascript", "c" != "c++"),
  // and a trailing "." is fine when it ends a sentence ("... Node.js.").
  return new RegExp(`(?<![a-z0-9+#.])(?:${forms})(?![a-z0-9+#]|\\.[a-z0-9])`, "i");
}

const REGEX_CACHE = new Map(ALL_SKILLS.map((s) => [s, buildRegex(s)]));

/** Does this text mention the skill (or one of its aliases)? */
function textHasSkill(text, skill) {
  const re = REGEX_CACHE.get(skill) || buildRegex(skill);
  return re.test(text);
}

/** All skills from the vocabulary that appear in the text. */
function findSkills(text) {
  return ALL_SKILLS.filter((s) => textHasSkill(text, s));
}

module.exports = { ALL_SKILLS, textHasSkill, findSkills };
