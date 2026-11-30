const mongoose = require("mongoose");
const { HttpError } = require("../lib/httpError");

function notFoundHandler(req, res) {
  res.status(404).json({ success: false, message: "No such endpoint." });
}

// Express identifies error handlers by their four parameters, so `next` must stay.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ success: false, message: err.message, errors: err.details });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(404).json({ success: false, message: "Not found." });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Request body is not valid JSON." });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request body is too large." });
  }
  if (err?.code === "CORS_REJECTED") {
    return res.status(403).json({ success: false, message: "Origin not allowed." });
  }

  // Unexpected failure: log the error, never the request body (it may contain passwords).
  console.error(`[${req.method} ${req.originalUrl}]`, err);
  res.status(500).json({ success: false, message: "Something went wrong on our side. Please try again." });
}

module.exports = { notFoundHandler, errorHandler };
