/**
 * Rate limiting: "at most N requests per time window per client".
 *
 * WHY:
 *  - Brute force: without a limit, a script can try 100,000 passwords on /login.
 *  - Cost: each AI call costs money. One user with a loop could burn your quota.
 *  - Fairness / DoS: one noisy client shouldn't slow everyone else down.
 *
 * ALGORITHMS (interview favourite):
 *  - Fixed window:   count per clock window (e.g. 10:00-10:15). Simple, but allows
 *                    a 2x burst at the boundary (N at 10:14:59, N at 10:15:00).
 *  - Sliding window: looks at the last 15 minutes from NOW. Smoother, more memory.
 *  - Token bucket:   tokens refill at a steady rate, each request spends one.
 *                    Allows short bursts but caps the average rate.
 *  - Leaky bucket:   requests drain at a constant rate (smooths traffic out).
 * express-rate-limit uses a fixed window. That's fine for these purposes.
 *
 * WHY REDIS: with an in-memory counter, 3 API instances each allow N, so the
 * real limit is 3N, and a restart resets everything. The Redis store shares one
 * counter across all instances. If Redis is unavailable we fall back to memory
 * (still protects a single instance), and `passOnStoreError` makes a Redis
 * outage FAIL OPEN (allow requests) instead of taking the whole API down.
 * Fail-open vs fail-closed is a deliberate choice: for a login limiter at a
 * bank you might choose fail-closed.
 *
 * Limiters are created AFTER Redis connects (server.js connects first), which
 * is why this module exports a factory.
 */
const { rateLimit } = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const env = require("../config/env");
const logger = require("../config/logger");
const AppError = require("../utils/AppError");
const { rejections } = require("../services/metrics");
const { getRedis, isRedisReady } = require("../config/redis");

const makeStore = (prefix) => {
    if (!isRedisReady()) return undefined; // undefined = express-rate-limit's MemoryStore
    return new RedisStore({
        prefix: `rl:${prefix}:`,
        sendCommand: (command, ...args) => getRedis().call(command, ...args),
    });
};

const createLimiter = ({
    name,
    windowMs,
    limit,
    message,
    keyGenerator,
    skipSuccessfulRequests = false,
    skip,
}) =>
    rateLimit({
        windowMs,
        limit,
        // Standard "RateLimit-*" headers tell well-behaved clients how much they have left.
        standardHeaders: "draft-8",
        legacyHeaders: false,
        store: makeStore(name),
        passOnStoreError: true, // Redis hiccup -> allow the request (fail open)
        skipSuccessfulRequests,
        ...(skip && { skip }),
        ...(keyGenerator && { keyGenerator }),
        // Answer in our standard error format (Retry-After is set by the library).
        handler: (req, res, next) => {
            req.log?.warn({ limiter: name, key: req.rateLimit?.key }, "Rate limit exceeded");
            rejections.inc({ reason: `rate_limit_${name}` });
            next(new AppError(429, message, { code: "RATE_LIMITED" }));
        },
    });

const createRateLimiters = () => {
    if (!isRedisReady()) logger.warn("Rate limiters using in-memory store (per-process counters)");

    return {
        // Everything under /api: generous, just stops floods. Keyed by IP.
        // Local webcam frame streaming uses its own dedicated limiter below so it
        // never exhausts the global bucket and blocks voice STT or AI calls.
        global: createLimiter({
            name: "global",
            windowMs: 15 * 60 * 1000,
            limit: 300,
            skip: (req) =>
                req.method === "POST" && /\/body-language\/sessions\/[^/]+\/analyze-frame\/?$/.test(req.path),
            message: "Too many requests, please slow down.",
        }),

        // Body-language frame streaming: isolated bucket (per user) so continuous
        // posture analysis never interferes with Sarvam STT or Groq requests.
        // Runs after `protect`, so req.user is always present.
        bodyLanguage: createLimiter({
            name: "bodyLanguage",
            windowMs: 60 * 1000,
            limit: 240,
            keyGenerator: (req) => `user:${req.user.id}`,
            message: "Body language frame rate exceeded. Slowing down briefly.",
        }),

        // Login/register: strict, and only FAILED attempts count
        // (skipSuccessfulRequests), so a real user logging in normally never hits it.
        auth: createLimiter({
            name: "auth",
            windowMs: 15 * 60 * 1000,
            limit: 10,
            skipSuccessfulRequests: true,
            message: "Too many failed attempts. Please try again in 15 minutes.",
        }),

        // Public image upload (used at signup, so it can't require login).
        upload: createLimiter({
            name: "upload",
            windowMs: 60 * 60 * 1000,
            limit: 20,
            message: "Too many uploads, please try again later.",
        }),

        // AI: per USER, not per IP (many users can share one IP behind a NAT,
        // e.g. a college network). Must run after `protect` so req.user exists.
        ai: createLimiter({
            name: "ai",
            windowMs: 60 * 1000,
            limit: env.AI_PER_MINUTE,
            keyGenerator: (req) => `user:${req.user.id}`,
            message: "You're generating too fast. Please wait a minute.",
        }),
    };
};

// Routes are wired when app.js loads, but limiters can only be built once Redis
// is connected. `limit("auth")` returns a middleware that looks the real
// limiter up at REQUEST time. Before initRateLimiters() runs (e.g. in unit
// tests), it lets requests through.
let limiters = null;

const initRateLimiters = () => {
    limiters = createRateLimiters();
};

const limit = (name) => (req, res, next) => (limiters ? limiters[name](req, res, next) : next());

module.exports = { initRateLimiters, limit };
