/**
 * Reusable zod building blocks.
 *
 * Max lengths matter for more than tidiness: these strings end up inside AI
 * prompts (you pay per token) and in the database. Without a cap, one request
 * could send a 1 MB "role" and run up your Groq bill or stuff the prompt with
 * injected instructions.
 */
const { z } = require("zod");

// A MongoDB ObjectId is 24 hex characters. Checking it up front turns
// "/sessions/abc" into a clean 400 instead of a Mongoose CastError.
const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

const idParams = z.object({ id: objectId });

const requiredText = (label, max = 200) =>
    z
        .string({ error: `${label} is required` })
        .trim()
        .min(1, `${label} is required`)
        .max(max, `${label} must be at most ${max} characters`);

const optionalText = (label, max = 1000) =>
    z.string().trim().max(max, `${label} must be at most ${max} characters`).optional().default("");

// role / experience / topicsToFocus appear in sessions, mock tests,
// mock interviews and AI requests, so define them once.
const prepFields = {
    role: requiredText("Role", 100),
    experience: requiredText("Experience", 50),
    topicsToFocus: requiredText("Topics to focus", 500),
};

// A generated Q&A pair as stored in a session.
const qaItem = z.object({
    question: requiredText("Question", 2000),
    answer: z.string().max(20000).optional().default(""),
});

// ?limit=12&cursor=abc  (see utils/pagination.js)
// A hard max on `limit` matters: without it, ?limit=1000000 brings back the
// unbounded query that pagination is supposed to prevent.
const paginationQuery = z.object({
    limit: z.coerce.number().int().min(1).max(50).default(12),
    cursor: z.string().max(200).optional(),
});

module.exports = { z, objectId, idParams, requiredText, optionalText, prepFields, qaItem, paginationQuery };
