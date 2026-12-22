const { z, optionalText, prepFields, requiredText } = require("./common");

// MCQ shape is validated in detail by the Mongoose schema (4 options, index 0-3);
// here we only check the outline. z.looseObject keeps the extra keys
// (options, correctOptionIndex, explanation) instead of stripping them.
const mcqItem = z.looseObject({ question: requiredText("Question", 2000) });

const createMockTestSchema = z.object({
    ...prepFields,
    note: optionalText("Note", 1000),
    questions: z
        .array(mcqItem, { error: "Generated questions are required" })
        .min(1, "At least one question is required")
        .max(50, "At most 50 questions"),
});

const createMockInterviewSchema = z.object({
    ...prepFields,
    note: optionalText("Note", 1000),
    // The controller accepts either plain strings or { question } objects.
    questions: z
        .array(z.union([z.string().max(2000), z.looseObject({ question: z.string().max(2000) })]), {
            error: "Generated questions are required",
        })
        .min(5, "At least 5 questions are required")
        .max(20, "At most 20 questions"),
});

module.exports = { createMockTestSchema, createMockInterviewSchema };
