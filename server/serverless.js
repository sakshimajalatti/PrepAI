/**
 * Vercel (serverless) entry point. server.js is for long-running processes
 * (Docker, Kubernetes); this file is for Vercel.
 *
 * NAMING: not "vercel.js". Vercel reserves vercel.js/vercel.ts as config
 * files, and a vercel.js next to vercel.json fails every deploy with
 * "Multiple configuration files found".
 *
 * SERVERLESS vs A NORMAL SERVER:
 *  - There is no process we start and keep running. Vercel starts a function
 *    when a request arrives, may reuse it for later requests ("warm"), and
 *    freezes or kills it whenever it likes.
 *  - So: no app.listen() (Vercel calls our handler directly), no background
 *    worker (it would be frozen between requests), and no SIGTERM handling.
 *  - Initialisation (DB connection, rate limiters, storage) happens ONCE per
 *    cold start and is reused while the function stays warm.
 *  - Only /tmp is writable (see UPLOAD_DIR in config/env.js).
 *
 * Without REDIS_URL the app degrades gracefully: AI calls go straight to Groq
 * (no queue), rate limits use memory, and there's no cache or quota.
 */
const env = require("./config/env"); // validates config; a bad config fails here, visibly, in the Vercel logs
const logger = require("./config/logger");
const { connectDB } = require("./config/db");
const { connectRedis } = require("./config/redis");
const { initRateLimiters } = require("./middlewares/rateLimiter");
const { initAIQueue } = require("./services/queue/aiQueue");
const { initStorage } = require("./services/storage");
const app = require("./app");

let ready = null;

const init = async () => {
    await connectDB();
    await connectRedis(); // optional
    initRateLimiters();
    await initStorage();
    await initAIQueue(); // producer only; no worker here. Returns false without Redis.
    logger.info({ env: env.NODE_ENV }, "Serverless function initialised");
};

module.exports = async (req, res) => {
    // Start init once; concurrent cold requests share the same promise. If it
    // fails (e.g. database unreachable), forget it so the next request retries.
    ready ??= init().catch((err) => {
        ready = null;
        throw err;
    });

    try {
        await ready;
    } catch (err) {
        logger.error({ err }, "Initialisation failed");
        res.statusCode = 503;
        res.setHeader("Content-Type", "application/json");
        res.end(
            JSON.stringify({
                success: false,
                message: "Service is starting up or unavailable. Try again shortly.",
            })
        );
        return;
    }

    return app(req, res);
};
