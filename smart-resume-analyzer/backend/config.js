require("dotenv").config();

// Single place where environment variables are read.
// Nothing here is a secret by default: the API key is optional and only read from the environment.
// A copied-but-unedited .env.example must not count as a configured key.
const PLACEHOLDER_KEY = "your_api_key_here";
const apiKey = process.env.ANTHROPIC_API_KEY === PLACEHOLDER_KEY ? "" : process.env.ANTHROPIC_API_KEY || "";

module.exports = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/smart_resume_analyzer",
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  nodeEnv: process.env.NODE_ENV || "development",
  upload: {
    maxFileSizeBytes: 5 * 1024 * 1024, // 5 MB
    maxJobDescriptionChars: 10000,
    minJobDescriptionChars: 30,
  },
  llm: {
    apiKey,
    apiUrl: process.env.ANTHROPIC_API_URL || "https://api.anthropic.com/v1/messages", // override only in tests
    model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 30000,
    maxResumeChars: 12000,
  },
};
