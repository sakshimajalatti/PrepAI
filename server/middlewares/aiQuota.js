/**
 * Daily AI quota per user, e.g. 50 generations per day.
 *
 * RATE LIMIT vs QUOTA:
 *  - rate limit: protects the SYSTEM from bursts ("max 10 per minute")
 *  - quota:      a BUSINESS limit on total usage ("max 50 per day"). It's what
 *                SaaS free and paid plans are built on.
 *
 * HOW: one Redis counter per user per day:  quota:ai:<userId>:2026-12-04
 *   INCR  is atomic: two parallel requests can never both read "49" and
 *         both get in (the classic race condition of read-then-write in a DB).
 *   EXPIRE (NX = only if no TTL yet) cleans the key up automatically after 2
 *         days, so there's no cron job to delete old counters.
 * MULTI sends both commands as one atomic transaction in one round-trip.
 *
 * FAIRNESS: if the AI call fails with a 5xx (our fault, not the user's), the
 * unit is refunded (DECR), so users don't lose quota to outages.
 *
 * FAIL OPEN: no Redis means no quota enforcement (rate limits still apply).
 */
const env = require("../config/env");
const logger = require("../config/logger");
const AppError = require("../utils/AppError");
const { getRedis, isRedisReady } = require("../config/redis");
const { rejections } = require("../services/metrics");

const TWO_DAYS_SECONDS = 2 * 24 * 60 * 60;

const aiQuota = async (req, res, next) => {
    if (!isRedisReady()) return next();

    const day = new Date().toISOString().slice(0, 10); // UTC date, e.g. "2026-12-04"
    const key = `quota:ai:${req.user.id}:${day}`;
    const limit = env.AI_DAILY_QUOTA;

    let used;
    try {
        const results = await getRedis().multi().incr(key).expire(key, TWO_DAYS_SECONDS, "NX").exec();
        used = results[0][1];
    } catch (err) {
        logger.warn({ err: err.message }, "AI quota check failed, allowing request");
        return next();
    }

    res.setHeader("X-AI-Quota-Limit", limit);
    res.setHeader("X-AI-Quota-Remaining", Math.max(0, limit - used));

    if (used > limit) {
        await getRedis()
            .decr(key)
            .catch(() => {}); // a rejected request shouldn't count
        rejections.inc({ reason: "ai_quota" });
        throw new AppError(
            429,
            `Daily AI limit of ${limit} generations reached. It resets at midnight UTC.`,
            {
                code: "AI_QUOTA_EXCEEDED",
            }
        );
    }

    // Refund the unit if the generation failed on our side.
    res.on("finish", () => {
        if (res.statusCode >= 500 && isRedisReady())
            getRedis()
                .decr(key)
                .catch(() => {});
    });

    next();
};

module.exports = aiQuota;
