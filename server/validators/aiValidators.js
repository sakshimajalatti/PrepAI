/**
 * Validation for AI endpoints. These are the most expensive routes (each call
 * costs money and takes seconds), so strict caps on counts and lengths matter
 * most here. Rate limiting comes in Phase 3.
 */
const { z, objectId, optionalText, prepFields, requiredText } = require("./common");

// z.coerce accepts "10" as well as 10.
const questionCount = (max) =>
    z.coerce
        .number({ error: "numberOfQuestions must be a number" })
        .int()
        .min(1, "numberOfQuestions must be at least 1")
        .max(max, `numberOfQuestions must be at most ${max}`);

const generateQuestionsSchema = z.object({
    ...prepFields,
    numberOfQuestions: questionCount(20),
});

const generateExplanationSchema = z.object({
    question: requiredText("Question", 2000),
});

const generateMockSchema = z.object({
    ...prepFields,
    note: optionalText("Note", 1000),
    numberOfQuestions: questionCount(20),
});

const mockInterviewFeedbackSchema = z.object({
    interviewId: objectId,
    qaPairs: z
        .array(
            z.object({
                question: z.string().max(2000),
                userAnswer: z.string().max(10000).nullish(),
            }),
            { error: "qaPairs are required" }
        )
        .min(1, "At least one answer is required")
        .max(20),
    // Optional MediaPipe session summary collected during the mock interview (Phase 2).
    bodyLanguageSummary: z.any().optional(),
});

const studyMaterialSchema = z.object({
    sourceType: z.enum(["mock-test", "mock-interview"], { error: "Invalid sourceType" }),
    sourceId: objectId,
    // Shape differs per source (answers map for mock tests); controller handles it.
    answers: z.any().optional(),
});

const translateBatchSchema = z.object({
    targetLanguage: z.enum(["en", "hi", "kn", "mr", "ta", "te"], {
        error: "Unsupported target language",
    }),
    texts: z
        .array(z.string().max(4000, "Text item must be at most 4000 characters"), {
            error: "texts array is required",
        })
        .min(1, "At least one text item is required")
        .max(60, "At most 60 text items per request"),
});

module.exports = {
    generateQuestionsSchema,
    generateExplanationSchema,
    generateMockSchema,
    mockInterviewFeedbackSchema,
    studyMaterialSchema,
    translateBatchSchema,
};
