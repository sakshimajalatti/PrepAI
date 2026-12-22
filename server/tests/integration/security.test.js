/** Cross-cutting HTTP behaviour from app.js: headers, CORS, limits, errors, versioning. */
const request = require("supertest");
const app = require("../../app");
const { useTestDB } = require("../helpers/db");

useTestDB();

describe("security headers (helmet)", () => {
    it("sets protective headers and hides the X-Powered-By: Express fingerprint", async () => {
        const res = await request(app).get("/healthz");
        expect(res.headers["x-content-type-options"]).toBe("nosniff");
        expect(res.headers["x-frame-options"]).toBeDefined();
        expect(res.headers["x-powered-by"]).toBeUndefined();
    });
});

describe("CORS allow-list", () => {
    it("allows the configured frontend origin, with credentials", async () => {
        const res = await request(app).get("/healthz").set("Origin", "http://localhost:5173").expect(200);
        expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
        expect(res.headers["access-control-allow-credentials"]).toBe("true");
    });

    it("rejects any other website's origin", async () => {
        const res = await request(app).get("/healthz").set("Origin", "https://evil.example");
        expect(res.status).toBe(403);
        expect(res.headers["access-control-allow-origin"]).toBeUndefined();
    });
});

describe("request tracing", () => {
    it("returns an X-Request-Id, reusing the caller's one if given", async () => {
        const res = await request(app).get("/healthz").set("X-Request-Id", "trace-123");
        expect(res.headers["x-request-id"]).toBe("trace-123");
    });
});

describe("body limits & error format", () => {
    it("413 for a JSON body over 1 MB", async () => {
        const res = await request(app)
            .post("/api/v1/auth/login")
            .set("Content-Type", "application/json")
            .send(JSON.stringify({ email: "a@b.co", password: "x".repeat(1024 * 1024 + 10) }));
        expect(res.status).toBe(413);
    });

    it("400 (not 500) for malformed JSON", async () => {
        await request(app)
            .post("/api/v1/auth/login")
            .set("Content-Type", "application/json")
            .send("{bad json")
            .expect(400);
    });

    it("404 in the standard error format for unknown routes", async () => {
        const res = await request(app).get("/api/v1/nope").expect(404);
        expect(res.body).toMatchObject({ success: false, requestId: expect.any(String) });
    });
});

describe("API versioning", () => {
    it("the old /api/* paths still work but announce their deprecation", async () => {
        const res = await request(app).get("/api/auth/profile"); // 401 is fine: the route exists
        expect(res.status).toBe(401);
        expect(res.headers.deprecation).toBe("true");
        expect(res.headers.link).toContain("/api/v1");
    });
});
