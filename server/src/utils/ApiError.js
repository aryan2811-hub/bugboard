// A small error class that also carries an HTTP status code.
// Controllers throw these; the central error handler turns them into
// JSON like { message: "..." } with the right status.
class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = ApiError;
