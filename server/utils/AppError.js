/**
 * An error that is SAFE to show to the client.
 *
 * WHY: there are two kinds of errors:
 *  1. Expected / operational: "email already exists", "not found", "invalid id".
 *     The message is meant for the user, with a proper 4xx status code.
 *  2. Unexpected / programmer bugs: "Cannot read properties of undefined".
 *     The message may leak internals (file paths, query shapes) and must NOT be
 *     sent to the client in production; the client just gets a generic 500.
 *
 * Throwing an AppError marks an error as kind (1). Anything else is treated
 * as kind (2) by middlewares/errorHandler.js.
 *
 * `code` is a stable machine-readable string (e.g. "TOKEN_EXPIRED") that the
 * frontend can branch on, because human messages can change.
 */
class AppError extends Error {
    constructor(statusCode, message, { code, details } = {}) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }

    static badRequest(message = "Bad request", options) {
        return new AppError(400, message, { code: "BAD_REQUEST", ...options });
    }

    static unauthorized(message = "Not authorized", code = "UNAUTHORIZED") {
        return new AppError(401, message, { code });
    }

    static forbidden(message = "Forbidden") {
        return new AppError(403, message, { code: "FORBIDDEN" });
    }

    static notFound(message = "Resource not found") {
        return new AppError(404, message, { code: "NOT_FOUND" });
    }

    static conflict(message = "Conflict") {
        return new AppError(409, message, { code: "CONFLICT" });
    }
}

module.exports = AppError;
