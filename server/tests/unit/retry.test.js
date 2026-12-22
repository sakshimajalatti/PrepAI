/**
 * UNIT TEST: one function, no I/O. Fast (milliseconds) and precise: when it
 * fails, you know exactly which piece of logic broke.
 */
const { AxiosError } = require("axios");
const { withRetry, isRetryableError } = require("../../utils/retry");

// Builds the same error object axios throws for an HTTP status.
const httpError = (status, headers = {}) =>
    new AxiosError(`HTTP ${status}`, "ERR_BAD_RESPONSE", {}, {}, { status, headers, data: {} });
const networkError = () => new AxiosError("socket hang up", "ECONNRESET", {}, {});

describe("isRetryableError", () => {
    it.each([429, 500, 502, 503, 504])("retries HTTP %i (provider-side, transient)", (status) => {
        expect(isRetryableError(httpError(status))).toBe(true);
    });

    it.each([400, 401, 403, 404, 422])(
        "does NOT retry HTTP %i (our request is wrong; retrying can't fix it)",
        (status) => {
            expect(isRetryableError(httpError(status))).toBe(false);
        }
    );

    it("retries network errors (no response at all)", () => {
        expect(isRetryableError(networkError())).toBe(true);
    });

    it("does not retry plain programming errors", () => {
        expect(isRetryableError(new TypeError("x is undefined"))).toBe(false);
    });
});

describe("withRetry", () => {
    const fast = { baseDelayMs: 1, maxDelayMs: 5 }; // keep the test fast

    it("returns the first successful result without retrying", async () => {
        const fn = jest.fn().mockResolvedValue("ok");
        await expect(withRetry(fn, fast)).resolves.toBe("ok");
        expect(fn).toHaveBeenCalledTimes(1);
    });

    it("retries transient failures, then succeeds", async () => {
        const fn = jest
            .fn()
            .mockRejectedValueOnce(httpError(503))
            .mockRejectedValueOnce(networkError())
            .mockResolvedValue("ok");
        const onRetry = jest.fn();

        await expect(withRetry(fn, { ...fast, retries: 2, onRetry })).resolves.toBe("ok");
        expect(fn).toHaveBeenCalledTimes(3);
        expect(onRetry).toHaveBeenCalledTimes(2);
        expect(onRetry.mock.calls[0][0]).toMatchObject({ attempt: 1 });
    });

    it("gives up after `retries` extra attempts and throws the last error", async () => {
        const fn = jest.fn().mockRejectedValue(httpError(500));
        await expect(withRetry(fn, { ...fast, retries: 2 })).rejects.toMatchObject({
            response: { status: 500 },
        });
        expect(fn).toHaveBeenCalledTimes(3); // 1 try + 2 retries
    });

    it("fails immediately on a non-retryable error", async () => {
        const fn = jest.fn().mockRejectedValue(httpError(400));
        await expect(withRetry(fn, fast)).rejects.toMatchObject({ response: { status: 400 } });
        expect(fn).toHaveBeenCalledTimes(1);
    });

    it("honours the server's Retry-After header (capped by maxDelayMs)", async () => {
        const fn = jest
            .fn()
            .mockRejectedValueOnce(httpError(429, { "retry-after": "1" }))
            .mockResolvedValue("ok");
        const onRetry = jest.fn();

        await withRetry(fn, { baseDelayMs: 1, maxDelayMs: 20, onRetry });
        // Retry-After: 1 means 1000ms, capped to maxDelayMs = 20
        expect(onRetry.mock.calls[0][0].delay).toBe(20);
    });

    it("never waits longer than the exponential backoff ceiling (full jitter)", async () => {
        const fn = jest.fn().mockRejectedValue(httpError(503));
        const delays = [];
        await withRetry(fn, {
            retries: 3,
            baseDelayMs: 4,
            maxDelayMs: 100,
            onRetry: ({ delay }) => delays.push(delay),
        }).catch(() => {});
        // attempt n waits random(0 .. base * 2^n): <= 4, 8, 16
        delays.forEach((d, i) => expect(d).toBeLessThanOrEqual(4 * 2 ** i));
    });
});
