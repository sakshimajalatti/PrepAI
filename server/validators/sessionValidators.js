const { z, objectId, optionalText, prepFields, qaItem } = require("./common");

const createSessionSchema = z.object({
    ...prepFields,
    description: optionalText("Description", 1000),
    questions: z
        .array(qaItem, { error: "Questions are required" })
        .min(1, "At least one question is required")
        .max(50, "At most 50 questions per request"),
});

const addQuestionsSchema = z.object({
    sessionId: objectId,
    questions: z
        .array(qaItem, { error: "Questions are required" })
        .min(1, "At least one question is required")
        .max(50, "At most 50 questions per request"),
});

const updateNoteSchema = z.object({
    note: z.string().max(5000, "Note must be at most 5000 characters").optional().default(""),
});

module.exports = { createSessionSchema, addQuestionsSchema, updateNoteSchema };
