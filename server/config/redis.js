/**
 * Redis connection.
 *
 * WHAT IS REDIS: an in-memory key-value store. Reads and writes take well under
 * a millisecond, because everything lives in RAM. We use it for:
 *   - rate-limit counters, shared by ALL server instances (an in-memory
 *     counter only works with a single process)
 *   - AI daily quotas
 *   - caching (AI explanations, dashboard lists)
 *   - the BullMQ job queue
 *
 * DESIGN CHOICE: GRACEFUL DEGRADATION. Redis makes the app better, but its
 * outage must not take the whole app down. If Redis is missing or down:
 * rate limits fall back to memory, the cache is skipped, quotas are skipped
 * ("fail open"), and AI calls run directly instead of through the queue.
 *
 * TWO kinds of connections:
 *  - `redis` (shared, for commands): enableOfflineQueue=false +
 *    maxRetriesPerRequest=1 make commands FAIL FAST while Redis is down,
 *    instead of piling up and freezing every request.
 *  - BullMQ connections: BullMQ uses blocking commands and must retry forever,
 *    so it needs maxRetriesPerRequest=null (createBullConnection).
 */
const { Redis } = require("ioredis");
const env = require("./env");
const logger = require("./logger");

let redis = null;

const baseOptions = {
    // Reconnect forever with growing delays (max 5s), never give up.
    retryStrategy: (times) => Math.min(times * 200, 5_000),
    connectTimeout: 5_000,
};

const connectRedis = async () => {
    if (!env.REDIS_URL) {
        logger.warn("REDIS_URL not set: running without Redis (memory rate limits, no cache, no queue)");
        return null;
    }

    redis = new Redis(env.REDIS_URL, {
        ...baseOptions,
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        lazyConnect: true,
    });

    redis.on("ready", () => logger.info("Redis connected"));
    redis.on("error", (err) => logger.warn({ err: err.message }, "Redis error"));
    redis.on("end", () => logger.warn("Redis connection closed"));

    try {
        await redis.connect();
    } catch (err) {
        // Not fatal: ioredis keeps trying to reconnect in the background.
        logger.error({ err: err.message }, "Redis unavailable at startup, continuing in degraded mode");
    }
    return redis;
};

const getRedis = () => redis;
const isRedisReady = () => redis?.status === "ready";

const createBullConnection = () => new Redis(env.REDIS_URL, { ...baseOptions, maxRetriesPerRequest: null });

const disconnectRedis = async () => {
    if (redis) await redis.quit().catch(() => redis.disconnect());
};

module.exports = { connectRedis, getRedis, isRedisReady, createBullConnection, disconnectRedis };
