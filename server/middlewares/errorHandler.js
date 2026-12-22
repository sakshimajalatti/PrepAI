/**
 * Central error handling.
 *
 * WHY: before, every controller had its own try/catch and its own idea of an
 * error response; some leaked `error.message` (internal details) to the
 * client, some logged and some didn't. Now:
 *
 *   controller throws  ->  Express 5 catches it automatically  ->  errorHandler
 *
 * Express 5 forwards errors thrown in (or promises rejected by) async handlers
 * to the error middleware on its own. In Express 4 you needed try/catch or a
 * wrapper like express-async-handler; in Express 5 you can simply `throw`.
 *
 * Every error response now has the same shape:
 *   { success: false, message, code?, details?, requestId }
 */
const mongoose = require("mongoose");
const multer = require("multer");
const env = require("../config/env");
const AppError = require("../utils/AppError");

/** Turns known library errors into AppErrors with proper status codes. */
const normalizeError = (err) => {
    if (err instanceof AppError) return err;

    // e.g. GET /api/v1/sessions/not-an-id  -> Mongoose can't cast it to ObjectId
    if (err instanceof mongoose.Error.CastError) {
        return AppError.badRequest(`Invalid value for "${err.path}"`);
    }
    if (err instanceof mongoose.Error.ValidationError) {
        return new AppError(400, "Validation failed", {
            code: "VALIDATION_ERROR",
            details: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
        });
    }
    // Unique index violation
    if (err?.code === 11000) {
        const field = Object.keys(err.keyValue || {})[0] || "field";
        return AppError.conflict(`A record with this ${field} already exists`);
    }
    if (err instanceof multer.MulterError) {
        const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large" : err.message;
        return AppError.badRequest(message, { code: err.code });
    }
    // Thrown by express.json()
    if (err?.type === "entity.too.large") {
        return new AppError(413, "Request body is too large", { code: "PAYLOAD_TOO_LARGE" });
    }
    if (err?.type === "entity.parse.failed") {
        return AppError.badRequest("Malformed JSON in request body", { code: "INVALID_JSON" });
    }
    return err; // unknown -> treated as a 500
};

// Registered after all routes: anything reaching it matched no route.
const notFound = (req, res, next) => {
    next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

// Express identifies error middleware by its 4 arguments, so keep `next` even if unused.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
    const error = normalizeError(err);
    const statusCode = error.statusCode || 500;
    const isServerError = statusCode >= 500;

    if (isServerError) {
        // pino-http picks up res.err and logs it (with stack) in the request's log line.
        res.err = err;
    }

    res.status(statusCode).json({
        success: false,
        // Hide internal messages of unexpected errors in production.
        message: isServerError && env.isProduction ? "Internal server error" : error.message,
        code: error.code || (isServerError ? "INTERNAL_ERROR" : undefined),
        details: error.details,
        requestId: req.id,
        ...(env.isDevelopment && isServerError && { stack: err.stack }),
    });
};

module.exports = { notFound, errorHandler };
