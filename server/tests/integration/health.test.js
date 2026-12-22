/**
 * INTEGRATION TEST: the real Express app + real middleware + a real MongoDB.
 * Supertest calls the app IN MEMORY (no port, no network), which is possible
 * because app.js is separate from server.js (Phase 1).
 */
const request = require("supertest");
const app = require("../../app");
const { useTestDB } = require("../helpers/db");

useTestDB();

describe("health endpoints", () => {
    it("GET /healthz (liveness) always answers 200 without checking dependencies", async () => {
        const res = await request(app).get("/healthz").expect(200);
        expect(res.body).toEqual({ status: "ok" });
    });

    it("GET /readyz (readiness) reports dependency status; Redis disabled is still ready", async () => {
        const res = await request(app).get("/readyz").expect(200);
        expect(res.body).toMatchObject({
            status: "ready",
            checks: { database: "up", redis: "disabled", aiCircuitBreaker: "closed" },
        });
    });

    it("GET /readyz returns 503 while shutting down, so the load balancer drains this instance", async () => {
        app.locals.isShuttingDown = true;
        try {
            const res = await request(app).get("/readyz").expect(503);
            expect(res.body.status).toBe("not_ready");
        } finally {
            app.locals.isShuttingDown = false;
        }
    });
});
