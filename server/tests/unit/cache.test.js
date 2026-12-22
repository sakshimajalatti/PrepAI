/**
 * Cache behaviour WITHOUT Redis (degraded mode). The Redis-backed behaviour
 * (HIT/MISS, invalidation) is in tests/integration/redis.test.js.
 */
const cache = require("../../services/cache");

describe("cache.wrap without Redis", () => {
    it("fails open: computes the value and reports BYPASS", async () => {
        const onStatus = jest.fn();
        await expect(cache.wrap("k1", 60, async () => 42, { onStatus })).resolves.toBe(42);
        expect(onStatus).toHaveBeenCalledWith("BYPASS");
    });

    it("single-flight: concurrent misses for the same key share ONE computation", async () => {
        let release;
        const compute = jest.fn(() => new Promise((resolve) => (release = resolve)));

        const calls = Array.from({ length: 5 }, () => cache.wrap("hot-key", 60, compute));
        await new Promise((r) => setImmediate(r)); // let all 5 reach the in-flight check
        release("value");

        await expect(Promise.all(calls)).resolves.toEqual(Array(5).fill("value"));
        expect(compute).toHaveBeenCalledTimes(1); // stampede prevented
    });

    it("does not cache failures: the next call tries again", async () => {
        const compute = jest.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValue("ok");
        await expect(cache.wrap("k2", 60, compute)).rejects.toThrow("boom");
        await expect(cache.wrap("k2", 60, compute)).resolves.toBe("ok");
    });

    it("hashKey is deterministic and input-sensitive (content-addressed AI cache keys)", () => {
        expect(cache.hashKey("model", "prompt")).toBe(cache.hashKey("model", "prompt"));
        expect(cache.hashKey("model", "prompt")).not.toBe(cache.hashKey("model", "prompt!"));
        // the separator stops ("ab","c") and ("a","bc") from colliding
        expect(cache.hashKey("ab", "c")).not.toBe(cache.hashKey("a", "bc"));
    });
});
