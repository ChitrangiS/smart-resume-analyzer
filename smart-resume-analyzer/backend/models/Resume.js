const mongoose = require("mongoose");

const suggestionSchema = new mongoose.Schema(
  { priority: { type: String, enum: ["high", "medium", "low"] }, category: String, message: String },
  { _id: false }
);

const groupSchema = { matched: Number, total: Number, weight: String };

const aiFeedbackSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["ok", "unavailable"], required: true },
    reason: String,
    model: String,
    summary: String,
    strengths: [String],
    weaknesses: [String],
    bulletImprovements: [{ _id: false, original: String, improved: String, reason: String }],
  },
  { _id: false }
);

// Note: the uploaded file and the full resume text are NOT stored, only the analysis results.
const resumeSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    fileType: String,
    fileSize: Number,
    role: String,
    roleKey: String,
    matchScore: { type: Number, min: 0, max: 100 },
    scoreBreakdown: { core: groupSchema, advanced: groupSchema, soft: groupSchema },
    foundSkills: [String],
    missingSkills: [String],
    totalRoleSkills: Number,
    detectedSkills: [String],
    education: [String],
    experience: [String],
    sections: {
      summary: Boolean, experience: Boolean, education: Boolean, skills: Boolean,
      projects: Boolean, certifications: Boolean, achievements: Boolean,
    },
    suggestions: [suggestionSchema],
    wordFrequency: [{ _id: false, word: String, count: Number }],
    wordCount: Number,
    characterCount: Number,
    jobMatch: {
      provided: Boolean,
      score: Number, // null when the job description contained no recognizable skills
      requiredCount: Number,
      matchedSkills: [String],
      missingSkills: [String],
    },
    aiFeedback: aiFeedbackSchema,
  },
  { timestamps: true }
);

module.exports = mongoose.model("Resume", resumeSchema);
