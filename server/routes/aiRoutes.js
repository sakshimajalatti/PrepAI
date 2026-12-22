const express = require("express");
const {
    generateInterviewQuestion,
    generateConceptExplanation,
    generateMockTest,
    generateMockInterviewQuestions,
    generateMockInterviewFeedback,
    generateStudyMaterial,
    translateBatch,
} = require("../controllers/aiController");
const { protect } = require("../middlewares/authMiddleware");
const validate = require("../middlewares/validate");
const { limit } = require("../middlewares/rateLimiter");
const aiQuota = require("../middlewares/aiQuota");
const {
    generateQuestionsSchema,
    generateExplanationSchema,
    generateMockSchema,
    mockInterviewFeedbackSchema,
    studyMaterialSchema,
    translateBatchSchema,
} = require("../validators/aiValidators");

const router = express.Router();

// Order matters: who are you -> are you going too fast -> do you have quota left.
// The quota runs AFTER the rate limit so rejected bursts don't burn daily quota.
router.use(protect, limit("ai"), aiQuota);

router.post("/generate-questions", validate({ body: generateQuestionsSchema }), generateInterviewQuestion);
router.post(
    "/generate-explanation",
    validate({ body: generateExplanationSchema }),
    generateConceptExplanation
);
router.post("/generate-mock-test", validate({ body: generateMockSchema }), generateMockTest);
router.post(
    "/generate-mock-interview-questions",
    validate({ body: generateMockSchema }),
    generateMockInterviewQuestions
);
router.post(
    "/generate-mock-interview-feedback",
    validate({ body: mockInterviewFeedbackSchema }),
    generateMockInterviewFeedback
);
router.post("/generate-study-material", validate({ body: studyMaterialSchema }), generateStudyMaterial);
router.post("/translate-batch", validate({ body: translateBatchSchema }), translateBatch);

module.exports = router;
