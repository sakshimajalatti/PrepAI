const express = require("express");
const {
    validateAndExtractResume,
    getMyResume,
    uploadResume,
    streamMyResumeFile,
    getMyResumePreviewText,
    deleteMyResume,
    recommendSkillsForRole,
    updateJobPreference,
    analyzeSkillGap,
    generatePersonalizedPrep,
    startResumeInterview,
} = require("../controllers/resumeController");
const { protect } = require("../middlewares/authMiddleware");
const { resumeUpload } = require("../middlewares/uploadMiddleware");
const validate = require("../middlewares/validate");
const { limit } = require("../middlewares/rateLimiter");
const aiQuota = require("../middlewares/aiQuota");
const {
    recommendSkillsSchema,
    updateJobPreferenceSchema,
    skillGapSchema,
    personalizedQuestionsSchema,
    startResumeInterviewSchema,
} = require("../validators/resumeValidators");

const router = express.Router();

// Every resume endpoint is strictly authenticated and owner-scoped.
router.use(protect);

router.get("/me", getMyResume);
router.get("/file", streamMyResumeFile);
router.get("/preview-text", getMyResumePreviewText);
router.delete("/me", deleteMyResume);

// Validate upload bytes and extract text BEFORE hitting AI rate limit / daily quota.
router.post(
    "/upload",
    limit("upload"),
    resumeUpload.single("resume"),
    validateAndExtractResume,
    limit("ai"),
    aiQuota,
    uploadResume
);

router.put("/job-preference", validate({ body: updateJobPreferenceSchema }), updateJobPreference);

router.post(
    "/recommend-skills",
    limit("ai"),
    aiQuota,
    validate({ body: recommendSkillsSchema }),
    recommendSkillsForRole
);
router.post("/analyze-skill-gap", limit("ai"), aiQuota, validate({ body: skillGapSchema }), analyzeSkillGap);
router.post(
    "/generate-prep",
    limit("ai"),
    aiQuota,
    validate({ body: personalizedQuestionsSchema }),
    generatePersonalizedPrep
);
router.post(
    "/start-interview",
    limit("ai"),
    aiQuota,
    validate({ body: startResumeInterviewSchema }),
    startResumeInterview
);

module.exports = router;
