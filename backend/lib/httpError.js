/** An error that maps directly to an HTTP response. */
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const badRequest = (message, details) => new HttpError(400, message, details);
const unauthorized = (message = "Please sign in to continue.") => new HttpError(401, message);
const forbidden = (message = "You don't have access to this.") => new HttpError(403, message);
const notFound = (message = "Not found.") => new HttpError(404, message);
const conflict = (message, details) => new HttpError(409, message, details);
const badGateway = (message) => new HttpError(502, message);

module.exports = { HttpError, badRequest, unauthorized, forbidden, notFound, conflict, badGateway };
