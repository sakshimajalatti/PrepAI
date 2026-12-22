/**
 * Redis-backed features against a REAL Redis: cache, quotas, BullMQ queue.
 *
 * Skipped unless TEST_REDIS_URL is set, so `npm test` works on any machine:
 *   TEST_REDIS_URL=redis://localhost:6379/15 npm test   (docker compose Redis, db 15)
 * In CI (Phase 6) a Redis service container provides it.
 *
 * Env vars must be set BEFORE the app modules load (config/env.js reads them once).
 */
const REDIS_URL = process.env.TEST_REDIS_URL;
if (REDIS_URL) {
    process.env.REDIS_URL = REDIS_URL;
    process.env.AI_DAILY_QUOTA = "3";
}

const nock = require("nock");
const { useTestDB } = require("../helpers/db");
const { createUser, sessionPayload, auth } = require("../helpers/factories");

const describeIfRedis = REDIS_URL ? describe : describe.skip;

useTestDB();

describeIfRedis("with Redis", () => {
    const { connectRedis, disconnectRedis, getRedis } = require("../../config/redis");
    const { initAIQueue, startAIWorker, closeAIQueue } = require("../../services/queue/aiQueue");
    const GROQ = "https://api.groq.com";
    const GROQ_PATH = "/openai/v1/chat/completions";
    const groqReply = (content) => ({ choices: [{ message: { content } }] });

    beforeAll(async () => {
        await connectRedis();
        await getRedis().flushdb(); // test DB only (/15), never your dev data
        expect(await initAIQueue()).toBe(true);
        startAIWorker(); // in-process worker, like RUN_WORKER_IN_PROCESS=true
        nock.disableNetConnect();
        nock.enableNetConnect(/127\.0\.0\.1|localhost/);
    });

    afterAll(async () => {
        nock.cleanAll();
        nock.enableNetConnect();
        await closeAIQueue();
        await getRedis().flushdb();
        await disconnectRedis();
    });

    describe("dashboard list cache (cache-aside + versioned invalidation)", () => {
        it("MISS, then HIT, then MISS again after a write invalidates it", async () => {
            const u = await createUser();
            await auth(u.token).post("/api/v1/sessions/create").send(sessionPayload());

            const first = await auth(u.token).get("/api/v1/sessions/my-sessions").expect(200);
            const second = await auth(u.token).get("/api/v1/sessions/my-sessions").expect(200);
            expect(first.headers["x-cache"]).toBe("MISS");
            expect(second.headers["x-cache"]).toBe("HIT");
            expect(second.body).toEqual(first.body);

            await auth(u.token).post("/api/v1/sessions/create").send(sessionPayload()); // write -> version bump

            const third = await auth(u.token).get("/api/v1/sessions/my-sessions").expect(200);
            expect(third.headers["x-cache"]).toBe("MISS");
            expect(third.body.sessions).toHaveLength(2); // fresh data, not the stale cached list
        });
    });

    describe("AI through the BullMQ queue + daily quota", () => {
        it("runs the AI call as a queue job, caches explanations, and enforces the daily quota", async () => {
            const u = await createUser();
            const explain = () =>
                auth(u.token)
                    .post("/api/v1/ai/generate-explanation")
                    .send({ question: "What is a closure?" });

            // Call 1: MISS -> job goes through the queue -> worker -> (fake) Groq
            nock(GROQ).post(GROQ_PATH).reply(200, groqReply('{"title":"Closures","explanation":"..."}'));
            const first = await explain().expect(200);
            expect(first.headers["x-cache"]).toBe("MISS");
            expect(first.headers["x-ai-quota-remaining"]).toBe("2");

            // Call 2: same question -> served from cache, Groq is NOT called (no nock mock left)
            const second = await explain().expect(200);
            expect(second.headers["x-cache"]).toBe("HIT");
            expect(second.body).toEqual(first.body);

            // Call 3 uses the last unit of quota, call 4 is refused.
            await explain().expect(200);
            const refused = await explain().expect(429);
            expect(refused.body.code).toBe("AI_QUOTA_EXCEEDED");
        });

        it("refunds the quota when the AI call fails on our side (5xx)", async () => {
            const u = await createUser();
            nock(GROQ).post(GROQ_PATH).times(3).reply(500, {});

            const failed = await auth(u.token)
                .post("/api/v1/ai/generate-questions")
                .send({ role: "dev", experience: "1y", topicsToFocus: "js", numberOfQuestions: 1 });
            expect(failed.status).toBeGreaterThanOrEqual(500);

            const key = `quota:ai:${u.user._id}:${new Date().toISOString().slice(0, 10)}`;
            // wait for the 'finish' handler that performs the refund
            await new Promise((r) => setTimeout(r, 50));
            expect(Number(await getRedis().get(key))).toBe(0);
        });
    });
});
