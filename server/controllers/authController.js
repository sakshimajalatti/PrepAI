const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const storage = require("../services/storage");
const { detectImageType, IMAGE_TYPES } = require("../middlewares/uploadMiddleware");
const User = require("../models/user");
const AppError = require("../utils/AppError");
const {
    REFRESH_COOKIE_NAME,
    signAccessToken,
    signRefreshToken,
    verifyRefreshToken,
    setRefreshCookie,
    clearRefreshCookie,
} = require("../utils/tokens");

// Each +1 doubles hashing time. 12 is roughly 250ms: slow for brute force, fine for users.
const BCRYPT_ROUNDS = 12;

// A real bcrypt hash (computed once at startup) used to equalise timing (see loginUser).
const DUMMY_HASH = bcrypt.hashSync("timing-attack-dummy-password", BCRYPT_ROUNDS);

// Case-insensitive match WITHOUT a regex. Users created before emails were
// lowercased (e.g. "John@Mail.com") still match "john@mail.com".
const CASE_INSENSITIVE = { locale: "en", strength: 2 };

const toUserResponse = (user, accessToken) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    profileImageUrl: user.profileImageUrl,
    token: accessToken,
});

/** Issue an access token (response body) + refresh token (httpOnly cookie). */
const issueTokens = (res, user) => {
    setRefreshCookie(res, signRefreshToken(user));
    return signAccessToken(user._id);
};

// @desc    Register a new user
// @route   POST /api/v1/auth/register
// @access  Public
// No try/catch: Express 5 forwards thrown errors to middlewares/errorHandler.js
const registerUser = async (req, res) => {
    const { name, email, password, profileImageUrl } = req.body; // already validated by zod

    const userExists = await User.exists({ email }).collation(CASE_INSENSITIVE);
    if (userExists) {
        throw AppError.conflict("User already exists");
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await User.create({
        name,
        email,
        password: hashedPassword,
        profileImageUrl: profileImageUrl || null,
    });

    res.status(201).json(toUserResponse(user, issueTokens(res, user)));
};

// @desc    Login a user
// @route   POST /api/v1/auth/login
// @access  Public
const loginUser = async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).collation(CASE_INSENSITIVE).select("+password +tokenVersion");

    // TIMING ATTACK: if we returned immediately when the email doesn't exist,
    // "unknown email" would answer in ~5ms and "wrong password" in ~250ms
    // (bcrypt). An attacker could use that difference to find out which
    // emails are registered. So bcrypt runs either way.
    const isMatch = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);

    // Same message for both cases: don't reveal whether the email exists.
    if (!user || !isMatch) {
        throw AppError.unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
    }

    res.json(toUserResponse(user, issueTokens(res, user)));
};

// @desc    Get a new access token using the refresh-token cookie
// @route   POST /api/v1/auth/refresh
// @access  Public (authenticated by the httpOnly cookie)
const refreshAccessToken = async (req, res) => {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!refreshToken) {
        throw AppError.unauthorized("No refresh token", "NO_REFRESH_TOKEN");
    }

    let payload;
    try {
        payload = verifyRefreshToken(refreshToken);
    } catch {
        clearRefreshCookie(res);
        throw AppError.unauthorized("Session expired, please log in again", "INVALID_REFRESH_TOKEN");
    }

    const user = await User.findById(payload.sub).select("+tokenVersion");
    // Version mismatch = user logged out (or was force-logged-out) after this token was issued.
    if (!user || (user.tokenVersion ?? 0) !== payload.v) {
        clearRefreshCookie(res);
        throw AppError.unauthorized("Session expired, please log in again", "INVALID_REFRESH_TOKEN");
    }

    // ROTATION: every refresh also issues a NEW refresh token, so a long-lived
    // session keeps getting fresh cookies instead of reusing one token for 7 days.
    res.json({ token: issueTokens(res, user) });
};

// @desc    Logout: revoke refresh tokens and clear the cookie
// @route   POST /api/v1/auth/logout
// @access  Public (works even if the access token has already expired)
const logoutUser = async (req, res) => {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (refreshToken) {
        try {
            const { sub } = verifyRefreshToken(refreshToken);
            // Logs out ALL devices. Logging out only this device needs a list of
            // active tokens stored server-side (coming with Redis in Phase 3).
            await User.updateOne({ _id: sub }, { $inc: { tokenVersion: 1 } });
        } catch {
            // Invalid/expired token: nothing to revoke, just clear the cookie.
        }
    }
    clearRefreshCookie(res);
    res.json({ success: true, message: "Logged out" });
};

// @desc    Get user profile
// @route   GET /api/v1/auth/profile
// @access  Private
const getUserProfile = async (req, res) => {
    // protect() already loaded the user (password excluded by the schema).
    res.json(req.user);
};

// @desc    Upload a profile image
// @route   POST /api/v1/auth/upload-image
// @access  Public (needed during signup, before the user has an account)
const uploadImage = async (req, res) => {
    if (!req.file) {
        throw AppError.badRequest("No file uploaded");
    }

    // Trust the bytes, not the label the client sent (see uploadMiddleware.js).
    const realType = detectImageType(req.file.buffer);
    if (!realType) {
        throw AppError.badRequest("File content is not a valid image");
    }

    // Server-generated key: timestamp + UUID + extension from the DETECTED type.
    const key = `${Date.now()}-${crypto.randomUUID()}${IMAGE_TYPES[realType]}`;
    await storage.save(key, req.file.buffer, realType);

    // req.protocol is correct behind a proxy only because of app.set('trust proxy') in app.js.
    const imageUrl = `${req.protocol}://${req.get("host")}/uploads/${key}`;
    res.status(200).json({ imageUrl });
};

module.exports = {
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    getUserProfile,
    uploadImage,
};
