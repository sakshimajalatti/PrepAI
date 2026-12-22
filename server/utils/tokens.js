/**
 * JWT access + refresh tokens.
 *
 * THE PROBLEM WITH ONE LONG-LIVED TOKEN (what we had: 7 days, in localStorage):
 *   - A JWT can't be "taken back". If it's stolen (XSS, shared laptop, a log),
 *     the thief is logged in as the user for 7 days and there's nothing you
 *     can do short of changing JWT_SECRET for EVERYONE.
 *   - localStorage is readable by any JavaScript on the page, so one XSS bug
 *     means stolen tokens.
 *
 * THE STANDARD SOLUTION: two tokens.
 *   ACCESS token  : short-lived (15 min). Sent as "Authorization: Bearer ...".
 *                   If stolen, it's useless within minutes.
 *   REFRESH token : long-lived (7 days). Stored in an httpOnly cookie, which
 *                   JavaScript CANNOT read, so XSS can't steal it. Its only use
 *                   is POST /auth/refresh to get a new access token.
 *
 * REVOCATION: every user has a `tokenVersion` number, which is copied into each
 * refresh token. On logout we increment it, and every refresh token issued
 * before that stops working (on all devices).
 *
 * Signed with DIFFERENT secrets so one token type can never pass as the other.
 */
const jwt = require("jsonwebtoken");
const env = require("../config/env");

const REFRESH_COOKIE_NAME = "refreshToken";
// Pin the algorithm: never let the token header pick it (the "alg confusion" attack).
const ALGORITHM = "HS256";

const signAccessToken = (userId) =>
    // Payload shape { user: { id } } kept so existing tokens/clients stay compatible.
    jwt.sign({ user: { id: String(userId) } }, env.JWT_SECRET, {
        algorithm: ALGORITHM,
        expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    });

const signRefreshToken = (user) =>
    jwt.sign({ sub: String(user._id), v: user.tokenVersion ?? 0 }, env.JWT_REFRESH_SECRET, {
        algorithm: ALGORITHM,
        expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    });

const verifyAccessToken = (token) => jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });

const verifyRefreshToken = (token) => jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: [ALGORITHM] });

/**
 * Cookie flags, each one is a security control:
 *  httpOnly : JS can't read it (XSS protection)
 *  secure   : only sent over HTTPS (must be true in production)
 *  sameSite : "lax" in dev (localhost:5173 -> localhost:8000 count as the same site).
 *             "none" in production because the frontend and API live on
 *             different domains, so the cookie has to be sent cross-site;
 *             browsers only allow that together with secure: true.
 *  path     : the browser only sends the cookie to auth endpoints, not to
 *             every API call.
 */
const refreshCookieOptions = () => ({
    httpOnly: true,
    secure: env.COOKIE_SECURE, // defaults: production true, dev false (config/env.js)
    sameSite: env.COOKIE_SAMESITE, // defaults: production "none", dev "lax"
    path: "/api/v1/auth",
});

const setRefreshCookie = (res, refreshToken) => {
    const { exp } = jwt.decode(refreshToken); // cookie expires together with the token
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
        ...refreshCookieOptions(),
        expires: new Date(exp * 1000),
    });
};

const clearRefreshCookie = (res) => res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions());

module.exports = {
    REFRESH_COOKIE_NAME,
    signAccessToken,
    signRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
    setRefreshCookie,
    clearRefreshCookie,
};
