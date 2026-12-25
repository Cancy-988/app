/** An expected failure that should reach the client with a chosen status and code. */
export class ApiError extends Error {
  constructor(status, message, { code, errors, meta } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.meta = meta;
  }
}
