const User = require("../models/user");
const AppError = require("../utils/AppError");
const { verifyAccessToken } = require("../utils/tokens");

/**
 * Requires a valid access token. Attaches the user document to req.user.
 *
 * Bugs fixed compared to the old version:
 *  - If the token was valid but the user had been deleted, req.user was null
 *    and the controller crashed later with "Cannot read properties of null".
 *  - The error path used res.status().json() and then also fell into the
 *    "no token" branch, which risks sending two responses.
 *  - An expired token now returns code TOKEN_EXPIRED, so the frontend knows to
 *    call /auth/refresh instead of logging the user out.
 */
const protect = async (req, res, next) => {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
        throw AppError.unauthorized("Not authorized, no token", "NO_TOKEN");
    }

    let decoded;
    try {
        decoded = verifyAccessToken(header.slice("Bearer ".length));
    } catch (err) {
        if (err.name === "TokenExpiredError") {
            throw AppError.unauthorized("Access token expired", "TOKEN_EXPIRED");
        }
        throw AppError.unauthorized("Not authorized, token invalid", "INVALID_TOKEN");
    }

    const user = await User.findById(decoded.user?.id);
    if (!user) {
        throw AppError.unauthorized("User no longer exists", "USER_NOT_FOUND");
    }

    req.user = user;
    next();
};

module.exports = { protect };
