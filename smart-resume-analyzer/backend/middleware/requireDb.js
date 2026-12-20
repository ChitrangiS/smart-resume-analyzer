const mongoose = require("mongoose");
const { AppError } = require("../utils/errors");

// Fail fast with a clear 503 instead of letting Mongoose buffer for 10s and then error.
module.exports = (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return next(new AppError(503, "Database is not available right now. Please try again shortly."));
  }
  next();
};
