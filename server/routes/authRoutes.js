const express = require("express");
const {
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    getUserProfile,
    uploadImage,
} = require("../controllers/authController");
const { protect } = require("../middlewares/authMiddleware");
const { imageUpload } = require("../middlewares/uploadMiddleware");
const validate = require("../middlewares/validate");
const { limit } = require("../middlewares/rateLimiter");
const { registerSchema, loginSchema } = require("../validators/authValidators");

const router = express.Router();

// limit('auth'): 10 FAILED attempts per 15 min per IP (brute-force protection)
router.post("/register", limit("auth"), validate({ body: registerSchema }), registerUser);
router.post("/login", limit("auth"), validate({ body: loginSchema }), loginUser);
router.post("/refresh", refreshAccessToken); // uses the httpOnly refresh cookie
router.post("/logout", logoutUser);
router.get("/profile", protect, getUserProfile);
router.post("/upload-image", limit("upload"), imageUpload.single("image"), uploadImage);

module.exports = router;
