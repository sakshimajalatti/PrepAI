const express = require("express");
const { protect } = require("../middlewares/authMiddleware");
const { limit } = require("../middlewares/rateLimiter");
const {
    getHealth,
    createSession,
    calibrateSession,
    analyzeFrame,
    getSessionSummary,
    closeSession,
} = require("../controllers/bodyLanguageController");

const router = express.Router();

// All body-language endpoints require an authenticated user.
// Note: we intentionally do NOT apply the paid-AI quota limiter here because
// frame analysis runs locally on the Python MediaPipe service.
router.use(protect);

router.get("/health", getHealth);
router.post("/sessions", createSession);
router.post("/sessions/:sessionId/calibrate", calibrateSession);
router.post("/sessions/:sessionId/analyze-frame", limit("bodyLanguage"), analyzeFrame);
router.get("/sessions/:sessionId/summary", getSessionSummary);
router.delete("/sessions/:sessionId", closeSession);

module.exports = router;
