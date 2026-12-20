const test = require("node:test");
const assert = require("node:assert/strict");
const { findSkills } = require("../utils/skillMatcher");
const { detectSections, extractStructured } = require("../utils/resumeParser");
const { analyzeResume } = require("../utils/analyzer");
const { matchJobDescription } = require("../utils/jobMatcher");
const { validateFeedback, redactContactInfo } = require("../services/llmFeedback");

test("skill matcher: handles sentence-ending punctuation and aliases", () => {
  assert.deepEqual(findSkills("Built APIs in Node.js. Also Python."), ["node.js", "python"]);
  const found = findSkills("nodejs, Postgres, k8s, Mongo, RESTful APIs");
  for (const s of ["node.js", "postgresql", "kubernetes", "mongodb", "rest api"]) assert.ok(found.includes(s), s);
});

test("skill matcher: no false positives for 'java' in 'javascript', 'js' in 'node.js', or the words go/R&D", () => {
  assert.ok(!findSkills("I only know JavaScript").includes("java"));
  assert.ok(!findSkills("Built in Node.js").includes("javascript"));
  assert.deepEqual(findSkills("R&D team, go ahead, go-to-market"), []);
  assert.deepEqual(findSkills("Languages: Go, R"), ["go", "r"]);
});

test("section detection is heading-based, not keyword-anywhere", () => {
  const text = "Jane\nI studied at a university and use many tools.\nEXPERIENCE\nDid things\nSkills & Tools:\nPython";
  const s = detectSections(text);
  assert.equal(s.experience, true);
  assert.equal(s.skills, true);
  assert.equal(s.education, false); // the word "university" alone must not count
});

test("education/experience extraction, with graceful fallback when sections are missing", () => {
  const withSections = "Education\nB.Tech CSE, VIT Bhopal, 2026\nExperience\nIntern, Acme, 2025\nBuilt an API";
  const r = extractStructured(withSections);
  assert.deepEqual(r.education, ["B.Tech CSE, VIT Bhopal, 2026"]);
  assert.equal(r.experience.length, 2);
  const none = extractStructured("Just some text with no headings at all, but I hold a Bachelor of Science degree.");
  assert.equal(none.experience.length, 0);
});

test("analyzeResume returns a 0-100 score and handles a resume with no recognizable skills", () => {
  const r = analyzeResume("Hello. I like cooking and hiking and long walks on the beach. ".repeat(5), "backend");
  assert.equal(r.matchScore, 0);
  assert.equal(r.foundSkills.length, 0);
  assert.ok(r.suggestions.length > 0);
});

test("job matching: score = matched / required", () => {
  const jm = matchJobDescription(["python", "docker"], "We need Python, Docker, Kubernetes and AWS experience.");
  assert.equal(jm.requiredCount, 4);
  assert.deepEqual(jm.matchedSkills.sort(), ["docker", "python"]);
  assert.equal(jm.score, 50);
  assert.equal(matchJobDescription(["python"], "A friendly team that values kindness and curiosity.").score, null);
});

test("LLM output validation: accepts good JSON, drops fabricated bullets, rejects bad shapes", () => {
  const resume = "Built REST APIs with Node.js and Express serving 5000 daily requests.";
  const good = {
    summary: "Solid.", strengths: ["a"], weaknesses: ["b"],
    bulletImprovements: [
      { original: "Built REST APIs with Node.js and Express serving 5000 daily requests.", improved: "Better", reason: "r" },
      { original: "Led a team of 40 engineers at Google", improved: "Invented", reason: "r" }, // not in resume
    ],
  };
  const v = validateFeedback(good, resume);
  assert.equal(v.bulletImprovements.length, 1);
  assert.throws(() => validateFeedback({ summary: "x" }, resume));
  assert.throws(() => validateFeedback("nope", resume));
  assert.throws(() => validateFeedback({ summary: "", strengths: ["a"], weaknesses: ["b"] }, resume));
});

test("contact details are redacted but dates and scores are kept", () => {
  const out = redactContactInfo("a@b.com | +91 98765 43210 | 2022 - 2026 | CGPA 8.8");
  assert.ok(!out.includes("a@b.com") && !out.includes("98765"));
  assert.ok(out.includes("2022 - 2026") && out.includes("8.8"));
});
