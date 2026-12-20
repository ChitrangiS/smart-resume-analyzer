// Errors we throw on purpose. `status` is the HTTP status, `message` is safe to show to users.
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.isAppError = true;
  }
}
module.exports = { AppError };
