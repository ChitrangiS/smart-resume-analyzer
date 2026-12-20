const multer = require("multer");
const path = require("path");
const config = require("../config");
const { AppError } = require("../utils/errors");

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt"];

// Files are kept in memory only (max 5 MB) and never written to disk,
// so there is nothing to clean up and no uploaded resume is stored.
module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.upload.maxFileSizeBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return cb(new AppError(415, "Unsupported file type. Please upload a PDF, DOCX or TXT file."));
    }
    cb(null, true);
  },
});
