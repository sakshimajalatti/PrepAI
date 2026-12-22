/**
 * Retry with exponential backoff + jitter.
 *
 * WHY: calls to external services (Groq, Sarvam) fail TRANSIENTLY: a network
 * blip, a 502 from their load balancer, a 429 "slow down". Retrying after a
 * short wait often succeeds, and the user never sees the error.
 *
 * RULES OF GOOD RETRYING:
 *  1. Only retry what can succeed next time: network errors, timeouts, 429,
 *     5xx. NEVER retry a 400/401/403/404: the same request fails the same way.
 *  2. EXPONENTIAL backoff: wait 0.5s, 1s, 2s... so a struggling service gets
 *     breathing room instead of being hammered.
 *  3. JITTER (randomness): if 1000 clients all retry after exactly 1s, they
 *     hit the server in one synchronized wave (the "thundering herd").
 *     "Full jitter" = a random delay between 0 and the backoff.
 *  4. Respect Retry-After when the server sends it (common with 429).
 *  5. Retry at ONE layer only. If the HTTP client retries 3x, the queue
 *     retries 3x and the browser retries 3x, one failure becomes 27 calls.
 *     That's why the BullMQ job (services/queue) has attempts: 1.
 *
 * Only safe for IDEMPOTENT operations, or ones where a duplicate is harmless
 * (asking an LLM twice is fine; charging a card twice is not).
 */
const axios = require("axios");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryableError = (error) => {
    if (!axios.isAxiosError(error)) return false;
    if (!error.response) return true; // network error / timeout / DNS
    const { status } = error.response;
    return status === 429 || status >= 500;
};

const retryAfterMs = (error) => {
    const header = error?.response?.headers?.["retry-after"];
    const seconds = Number(header);
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null;
};

const withRetry = async (fn, { retries = 2, baseDelayMs = 500, maxDelayMs = 8_000, onRetry } = {}) => {
    for (let attempt = 0; ; attempt += 1) {
        try {
            return await fn(attempt);
        } catch (error) {
            if (attempt >= retries || !isRetryableError(error)) throw error;

            const backoff = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
            const delay = Math.min(maxDelayMs, retryAfterMs(error) ?? Math.random() * backoff); // full jitter
            onRetry?.({ attempt: attempt + 1, delay: Math.round(delay), error });
            await sleep(delay);
        }
    }
};

module.exports = { withRetry, isRetryableError, sleep };
