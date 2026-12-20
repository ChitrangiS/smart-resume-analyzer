const path = require("path");
const config = require("../config");
const skillsDataset = require("../data/skillsDataset");
const Resume = require("../models/Resume");
const { AppError } = require("../utils/errors");
const { extractText } = require("../utils/textExtractor");
const { analyzeResume } = require("../utils/analyzer");
const { matchJobDescription } = require("../utils/jobMatcher");
const { getAiFeedback } = require("../services/llmFeedback");

const OBJECT_ID = /^[a-f\d]{24}$/i;
const assertValidId = (id) => {
  if (!OBJECT_ID.test(id)) throw new AppError(400, "Invalid analysis id.");
};

// Wraps async handlers so any thrown error reaches the central error handler.
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

/** POST /api/resume/upload  (multipart: resume, role, jobDescription?) */
exports.uploadAndAnalyze = wrap(async (req, res) => {
  const { role } = req.body;
  const jobDescription = (req.body.jobDescription || "").trim();

  if (!req.file) throw new AppError(400, "No file uploaded. Attach your resume as the 'resume' field.");
  if (!role || !Object.hasOwn(skillsDataset, role)) throw new AppError(400, "Invalid or missing job role.");
  const { minJobDescriptionChars: minJd, maxJobDescriptionChars: maxJd } = config.upload;
  if (jobDescription && (jobDescription.length < minJd || jobDescription.length > maxJd)) {
    throw new AppError(400, `Job description must be between ${minJd} and ${maxJd} characters.`);
  }

  const resumeText = await extractText(req.file);
  const analysis = analyzeResume(resumeText, role);

  const jobMatch = jobDescription
    ? matchJobDescription(analysis.detectedSkills, jobDescription)
    : { provided: false };

  const aiFeedback = await getAiFeedback({
    resumeText,
    roleTitle: analysis.role,
    missingSkills: analysis.missingSkills,
    jobDescription,
    jobMissingSkills: jobMatch.missingSkills || [],
  });

  const doc = await Resume.create({
    ...analysis,
    originalName: req.file.originalname.slice(0, 200),
    fileType: path.extname(req.file.originalname).toLowerCase().slice(1),
    fileSize: req.file.size,
    jobMatch,
    aiFeedback,
  });

  res.status(201).json({ success: true, message: "Resume analyzed successfully", data: doc });
});

/** GET /api/resume/history */
exports.getHistory = wrap(async (req, res) => {
  const docs = await Resume.find()
    .select("originalName fileType role matchScore foundSkills missingSkills jobMatch.provided jobMatch.score createdAt")
    .sort({ createdAt: -1 })
    .limit(20);
  res.json({ success: true, data: docs });
});

/** GET /api/resume/:id */
exports.getAnalysis = wrap(async (req, res) => {
  assertValidId(req.params.id);
  const doc = await Resume.findById(req.params.id);
  if (!doc) throw new AppError(404, "Analysis not found.");
  res.json({ success: true, data: doc });
});

/** DELETE /api/resume/:id */
exports.deleteAnalysis = wrap(async (req, res) => {
  assertValidId(req.params.id);
  const doc = await Resume.findByIdAndDelete(req.params.id);
  if (!doc) throw new AppError(404, "Analysis not found.");
  res.json({ success: true, message: "Deleted successfully" });
});

/** GET /api/roles */
exports.getRoles = (req, res) => {
  const roles = Object.entries(skillsDataset).map(([key, val]) => ({
    key,
    title: val.title,
    coreSkillCount: val.coreSkills.length,
    advancedSkillCount: val.advancedSkills.length,
    softSkillCount: val.softSkills.length,
  }));
  res.json({ success: true, data: roles });
};
