/**
 * Redis cache helpers: the CACHE-ASIDE pattern.
 *
 *   read:  1. look in the cache  -> hit?  return it (fast, no DB/AI call)
 *          2. miss -> compute (DB query / AI call) -> store with a TTL -> return
 *   write: change the DB -> INVALIDATE the related cache entries
 *
 * "There are only two hard things in computer science: cache invalidation and
 * naming things." Three strategies are used here:
 *
 *  1. TTL (time to live): every key expires on its own. It's a safety net:
 *     even if invalidation is forgotten somewhere, data is never stale for
 *     longer than the TTL.
 *  2. VERSIONED KEYS (namespace versioning): instead of finding and deleting
 *     every key for "user 42's sessions" (all page sizes, all cursors), keys
 *     include a version number:  list:sessions:42:v7:...  On a write we just
 *     INCR the version to 8. Old keys are never read again and expire through
 *     their TTL. One O(1) command, no key scanning.
 *  3. CONTENT-ADDRESSED KEYS for AI answers: the key is a hash of the input,
 *     so the same question always maps to the same cached answer.
 *
 * STAMPEDE PROTECTION: if 100 requests miss the same key at the same moment,
 * we must not run 100 identical DB queries or AI calls. `inflight` makes them
 * share ONE computation ("single-flight", per process).
 *
 * Every function FAILS OPEN: if Redis is down, it acts like a cache miss.
 */
const crypto = require("crypto");
const logger = require("../config/logger");
const { getRedis, isRedisReady } = require("../config/redis");
const { cacheRequests } = require("./metrics");

const inflight = new Map();

const hashKey = (...parts) => crypto.createHash("sha256").update(parts.join("\u0000")).digest("hex");

const get = async (key) => {
    if (!isRedisReady()) return null;
    try {
        const raw = await getRedis().get(key);
        return raw ? JSON.parse(raw) : null;
    } catch (err) {
        logger.warn({ err: err.message, key }, "cache get failed");
        return null;
    }
};

const set = async (key, value, ttlSeconds) => {
    if (!isRedisReady()) return;
    try {
        await getRedis().set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch (err) {
        logger.warn({ err: err.message, key }, "cache set failed");
    }
};

/**
 * Return the cached value, or compute + cache it.
 * `onStatus` is optional and receives "HIT" | "MISS" | "BYPASS" (Redis down),
 * used to set an X-Cache header so you can watch the cache work.
 * `name` labels the cache_requests_total metric (hit ratio per cache in Grafana).
 */
const wrap = async (key, ttlSeconds, compute, { onStatus, name = "other" } = {}) => {
    const cached = await get(key);
    if (cached !== null) {
        onStatus?.("HIT");
        cacheRequests.inc({ cache: name, result: "hit" });
        return cached;
    }
    const status = isRedisReady() ? "MISS" : "BYPASS";
    onStatus?.(status);
    cacheRequests.inc({ cache: name, result: status.toLowerCase() });

    if (inflight.has(key)) return inflight.get(key);

    const promise = (async () => {
        try {
            const value = await compute();
            if (value !== undefined && value !== null) await set(key, value, ttlSeconds);
            return value;
        } finally {
            inflight.delete(key);
        }
    })();

    inflight.set(key, promise);
    return promise;
};

// ---- namespace versioning ----
const versionKey = (namespace) => `ver:${namespace}`;

const getVersion = async (namespace) => {
    if (!isRedisReady()) return 0;
    try {
        return Number(await getRedis().get(versionKey(namespace))) || 0;
    } catch {
        return 0;
    }
};

/** Invalidate everything cached under `namespace`. */
const invalidate = async (namespace) => {
    if (!isRedisReady()) return;
    try {
        await getRedis().incr(versionKey(namespace));
    } catch (err) {
        logger.warn({ err: err.message, namespace }, "cache invalidate failed");
    }
};

module.exports = { get, set, wrap, hashKey, getVersion, invalidate };
