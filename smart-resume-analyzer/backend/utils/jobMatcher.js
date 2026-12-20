const { findSkills } = require("./skillMatcher");

/**
 * Compare the skills found in the resume with the skills mentioned in a job description.
 *   score = matched required skills / required skills in the JD x 100
 * Only skills from the app's built-in skill list can be detected, so this is an estimate.
 */
function matchJobDescription(resumeSkills, jobDescription) {
  const required = findSkills(jobDescription);
  const have = new Set(resumeSkills);
  const matched = required.filter((s) => have.has(s));
  const missing = required.filter((s) => !have.has(s));
  return {
    provided: true,
    requiredCount: required.length,
    matchedSkills: matched,
    missingSkills: missing,
    score: required.length ? Math.round((matched.length / required.length) * 100) : null,
  };
}

module.exports = { matchJobDescription };
