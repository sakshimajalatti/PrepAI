/**
 * All API routes in one router, so it can be mounted under a version prefix
 * (app.js mounts it at /api/v1).
 *
 * WHY VERSIONING: once a mobile app or another team depends on your API, you
 * can't change response shapes without breaking them. With /api/v1 you can
 * later ship /api/v2 alongside it and retire v1 gradually.
 */
const express = require("express");

const router = express.Router();

router.use("/auth", require("./authRoutes"));
router.use("/sessions", require("./sessionRoutes"));
router.use("/questions", require("./questionRoutes"));
router.use("/ai", require("./aiRoutes"));
router.use("/mock-tests", require("./mockTestRoutes"));
router.use("/mock-interviews", require("./mockInterviewRoutes"));
router.use("/sarvam", require("./sarvamRoutes"));
router.use("/resumes", require("./resumeRoutes"));
router.use("/body-language", require("./bodyLanguageRoutes"));

module.exports = router;
