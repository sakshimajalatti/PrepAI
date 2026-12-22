/**
 * Rate limiting, in-memory store (no Redis). Each Jest test FILE gets a fresh
 * module registry, so the counters here can't leak into other files.
 */
const request = require("supertest");
const app = require("../../app");
const { initRateLimiters } = require("../../middlewares/rateLimiter");
const { useTestDB } = require("../helpers/db");
const { createUser } = require("../helpers/factories");

useTestDB();

// Users are created up front: register shares the per-IP "auth" budget with
// login, so after the brute-force test below this IP can't register either.
let victim;
let heavy;
let light;
beforeAll(async () => {
    initRateLimiters();
    [victim, heavy, light] = await Promise.all([createUser(), createUser(), createUser()]);
});

describe("auth brute-force protection", () => {
    it("blocks the 11th FAILED login within 15 minutes with 429 + standard headers", async () => {
        const attempt = () =>
            request(app).post("/api/v1/auth/login").send({ email: victim.email, password: "wrong-password" });

        for (let i = 0; i < 10; i += 1) await attempt().expect(401);

        const blocked = await attempt().expect(429);
        expect(blocked.body.code).toBe("RATE_LIMITED");
        expect(blocked.headers["retry-after"]).toBeDefined();
        expect(blocked.headers.ratelimit).toBeDefined(); // IETF draft-8 "RateLimit" header

        // ...and the rejection is visible to Prometheus (Phase 9).
        const metrics = await request(app).get("/metrics").expect(200);
        expect(metrics.text).toMatch(/requests_rejected_total\{[^}]*reason="rate_limit_auth"[^}]*\} 1/);
    });
});

describe("per-user AI limit", () => {
    it("counts per USER, so one user hitting the limit doesn't block another", async () => {
        const env = require("../../config/env");
        // Invalid body -> 400 after the limiter, so no AI call is made, but the request still counts.
        const hit = (u) =>
            request(app)
                .post("/api/v1/ai/generate-questions")
                .set("Authorization", `Bearer ${u.token}`)
                .send({});

        for (let i = 0; i < env.AI_PER_MINUTE; i += 1) await hit(heavy).expect(400);
        await hit(heavy).expect(429);
        await hit(light).expect(400); // different user, own budget
    });
});
