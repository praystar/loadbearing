/** An expected failure that is safe to describe to the client. */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details) {
    return new AppError(400, 'BAD_REQUEST', message, details);
  }

  static unauthorized(code, message) {
    return new AppError(401, code, message);
  }

  static forbidden(code, message) {
    return new AppError(403, code, message);
  }

  static notFound(what) {
    return new AppError(404, 'NOT_FOUND', `${what} not found`);
  }

  static conflict(code, message) {
    return new AppError(409, code, message);
  }
}
