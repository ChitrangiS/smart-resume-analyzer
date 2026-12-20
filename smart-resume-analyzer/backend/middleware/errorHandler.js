const multer = require("multer");
const mongoose = require("mongoose");
const { AppError } = require("../utils/errors");

const notFound = (req, res) =>
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });

// Central error handler: every error ends up here and is turned into { success:false, message }.
// Unknown errors are logged, but their internal message is never sent to the client.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const map = {
      LIMIT_FILE_SIZE: [413, "File is too large. Maximum size is 5 MB."],
      LIMIT_UNEXPECTED_FILE: [400, 'Unexpected file field. Upload the resume using the field name "resume".'],
    };
    const [status, message] = map[err.code] || [400, "Invalid file upload."];
    return res.status(status).json({ success: false, message });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({ success: false, message: err.message });
  }
  if (err instanceof mongoose.Error.CastError || err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ success: false, message: "Invalid request data." });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Malformed JSON body." });
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Something went wrong on the server." });
};

module.exports = { notFound, errorHandler };
