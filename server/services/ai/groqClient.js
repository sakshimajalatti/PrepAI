/**
 * Groq (LLM) client with production-grade resilience.
 *
 * Moved out of aiController so that BOTH the API process and the BullMQ worker
 * process (worker.js) can use it.
 *
 * Every call to Groq goes through 3 layers:
 *
 *   callGroqChat()
 *     -> CIRCUIT BREAKER (opossum)   is Groq known to be down? then fail instantly
 *        -> RETRY (utils/retry.js)   transient error? wait (backoff + jitter), try again
 *           -> axios with TIMEOUT    never wait forever for a response
 *
 * TIMEOUT: without one, a hung request ties up a connection, memory and a
 * worker slot indefinitely.
 *
 * CIRCUIT BREAKER, named after an electrical breaker:
 *   CLOSED    normal: requests flow through.
 *   OPEN      too many recent failures (>= 50% of at least 5 calls): every call
 *             fails IMMEDIATELY with 503 for 30s, without touching Groq. Users
 *             get a fast, clear error instead of waiting 30s for a timeout,
 *             and a struggling provider gets time to recover instead of being
 *             hammered with retries.
 *   HALF_OPEN after 30s, ONE trial request is allowed through. Success means
 *             CLOSED again, failure means OPEN again.
 * Only provider failures (network, 429, 5xx) count. A 400 is our bug, not an
 * outage, so it must not trip the breaker (see errorFilter).
 */
const axios = require("axios");
const CircuitBreaker = require("opossum");
const env = require("../../config/env");
const logger = require("../../config/logger");
const { withRetry, isRetryableError } = require("../../utils/retry");

const GROQ_API_URL =
    process.env.GROQ_API_BASE_URL ||
    process.env.GROK_API_BASE_URL ||
    "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL || process.env.GROK_MODEL || "openai/gpt-oss-120b";

const createHttpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const safelyStringify = (value) => {
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
};

const sanitizeJSONText = (value) =>
    value
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .replace(/,\s*([}\]])/g, "$1")
        .trim();

const extractFirstJSONObjectOrArray = (text) => {
    const startIndex = text.search(/[[{]/);

    if (startIndex === -1) {
        return null;
    }

    let inString = false;
    let escapeNext = false;
    const stack = [];

    for (let i = startIndex; i < text.length; i += 1) {
        const char = text[i];

        if (inString) {
            if (escapeNext) {
                escapeNext = false;
            } else if (char === "\\") {
                escapeNext = true;
            } else if (char === '"') {
                inString = false;
            }
            continue;
        }

        if (char === '"') {
            inString = true;
            continue;
        }

        if (char === "{") {
            stack.push("}");
            continue;
        }

        if (char === "[") {
            stack.push("]");
            continue;
        }

        if ((char === "}" || char === "]") && stack.length > 0) {
            const expected = stack.pop();
            if (char !== expected) {
                return null;
            }

            if (stack.length === 0) {
                return text.slice(startIndex, i + 1);
            }
        }
    }

    return null;
};

const tryParseJSONResponse = (rawText) => {
    const cleanedText = sanitizeJSONText(rawText);
    const extracted = extractFirstJSONObjectOrArray(cleanedText);

    const candidates = [cleanedText];
    if (extracted && extracted !== cleanedText) {
        candidates.push(sanitizeJSONText(extracted));
    }

    for (const candidate of candidates) {
        try {
            return JSON.parse(candidate);
        } catch {
            // Try next candidate.
        }
    }

    return null;
};

// ---------------------------------------------------------------------------
// Resilient transport
// ---------------------------------------------------------------------------

/** One raw HTTP call to Groq, with timeout + retry. Returns the message text. */
const postChatCompletion = async ({ messages, temperature }) => {
    const apiKey = env.GROQ_API_KEY.trim();

    const response = await withRetry(
        () =>
            axios.post(
                GROQ_API_URL,
                { model: GROQ_MODEL, messages, temperature },
                {
                    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
                    timeout: env.GROQ_TIMEOUT_MS,
                }
            ),
        {
            retries: 2,
            onRetry: ({ attempt, delay, error }) =>
                logger.warn(
                    { attempt, delay, status: error.response?.status, code: error.code },
                    "Groq call failed, retrying"
                ),
        }
    );

    return response?.data?.choices?.[0]?.message?.content;
};

const breaker = new CircuitBreaker(postChatCompletion, {
    timeout: false, // axios already enforces a timeout per attempt
    errorThresholdPercentage: 50, // open when >= 50% of calls in the window fail...
    volumeThreshold: 5, // ...but only after at least 5 calls (don't open on 1 of 1)
    rollingCountTimeout: 60_000, // the statistics window
    resetTimeout: 30_000, // OPEN -> HALF_OPEN after 30s
    // Returning true = "this error does NOT count as a failure".
    errorFilter: (error) => !isRetryableError(error),
});

breaker.on("open", () => logger.error("Groq circuit breaker OPEN: failing fast for 30s"));
breaker.on("halfOpen", () => logger.warn("Groq circuit breaker HALF_OPEN: sending a trial request"));
breaker.on("close", () => logger.info("Groq circuit breaker CLOSED: Groq healthy again"));

const getBreakerState = () => (breaker.opened ? "open" : breaker.halfOpen ? "half_open" : "closed");

/** All Groq traffic goes through here. Converts failures into HTTP-style errors. */
const callGroqChat = async ({ messages, temperature }) => {
    try {
        return await breaker.fire({ messages, temperature });
    } catch (error) {
        if (error?.code === "EOPENBREAKER") {
            throw createHttpError(
                503,
                "AI service is temporarily unavailable. Please try again in a minute."
            );
        }
        if (axios.isAxiosError(error)) {
            if (error.code === "ECONNABORTED") {
                throw createHttpError(504, "AI service took too long to respond. Please try again.");
            }
            const status = error.response?.status;
            const providerMessage =
                error.response?.data?.error?.message || error.response?.data?.error || error.message;
            logger.error({ status, providerMessage }, "Groq API request failed");
            throw createHttpError(
                status === 429 ? 503 : 502,
                status === 429
                    ? "AI service is busy right now. Please try again shortly."
                    : "AI service request failed. Please try again."
            );
        }
        throw error;
    }
};

// ---------------------------------------------------------------------------
// Prompt -> parsed JSON (logic unchanged from the original aiController)
// ---------------------------------------------------------------------------

const repairJSONWithGroq = ({ rawText, expectedType }) => {
    const targetDescription = expectedType === "array" ? "a valid JSON array" : "a valid JSON object";
    const repairPrompt = `Convert the following content into ${targetDescription}. Return ONLY strict JSON with no markdown and no extra text.\n\nCONTENT:\n${rawText}`;

    return callGroqChat({
        messages: [
            { role: "system", content: "You are a JSON repair tool. Output only strict valid JSON." },
            { role: "user", content: repairPrompt },
        ],
        temperature: 0,
    });
};

const parseJSONResponse = async ({ rawText, expectedType }) => {
    const directParsed = tryParseJSONResponse(rawText);
    if (directParsed !== null) return directParsed;

    const repairedText = await repairJSONWithGroq({ rawText, expectedType });
    const repairedParsed = repairedText ? tryParseJSONResponse(repairedText) : null;
    if (repairedParsed !== null) return repairedParsed;

    throw createHttpError(502, "AI service returned an invalid response. Please try again.");
};

/** Send a prompt, get back parsed JSON (expectedType: "array" | "object"). */
const generateFromGroq = async (prompt, expectedType) => {
    const rawText = await callGroqChat({
        messages: [
            {
                role: "system",
                content: "You are a precise assistant that follows formatting instructions exactly.",
            },
            { role: "user", content: prompt },
        ],
        temperature: 0.3,
    });

    if (!rawText) {
        throw createHttpError(502, "No content returned from the AI service.");
    }

    return parseJSONResponse({ rawText, expectedType });
};

module.exports = {
    generateFromGroq,
    createHttpError,
    safelyStringify,
    getBreakerState,
    GROQ_MODEL,
    tryParseJSONResponse, // exported for unit tests
};
