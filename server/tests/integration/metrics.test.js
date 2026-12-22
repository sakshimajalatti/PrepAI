/**
 * GET /metrics: the Prometheus scrape endpoint (Phase 9).
 *
 * Checks that the metrics exist, that the HTTP histogram uses the ROUTE
 * PATTERN (bounded cardinality) and not the raw URL, and that the AI, cache and
 * rejection metrics move when the matching code runs.
 */
const request = require("supertest");
const nock = require("nock");
const app = require("../../app");
const { useTestDB } = require("../helpers/db");
const { createUser, auth } = require("../helpers/factories");

useTestDB();

const GROQ = "https://api.groq.com";
const GROQ_PATH = "/openai/v1/chat/completions";
const groqReply = (content) => ({ choices: [{ message: { role: "assistant", content } }] });

const scrape = async () => (await request(app).get("/metrics").expect(200)).text;

let user;
beforeAll(async () => {
    nock.disableNetConnect();
    nock.enableNetConnect(/127\.0\.0\.1|localhost/);
    user = await createUser();
});
afterEach(() => nock.cleanAll());
afterAll(() => nock.enableNetConnect());

describe("GET /metrics", () => {
    it("serves the Prometheus text format with runtime and app metrics", async () => {
        const res = await request(app).get("/metrics").expect(200);
        expect(res.headers["content-type"]).toMatch(/text\/plain/);
        expect(res.text).toMatch(/process_cpu_user_seconds_total/);
        expect(res.text).toMatch(/nodejs_eventloop_lag_seconds/);
        expect(res.text).toMatch(/ai_circuit_breaker_state\{service="proprep-api"\} 0/);
    });

    it("labels requests by route pattern, never by the concrete URL", async () => {
        await auth(user.token).get("/api/v1/sessions/aaaaaaaaaaaaaaaaaaaaaaaa").expect(404);
        const text = await scrape();
        expect(text).toMatch(
            /http_request_duration_seconds_count\{[^}]*route="\/api\/v1\/sessions\/:id"[^}]*\}/
        );
        expect(text).not.toMatch(/aaaaaaaaaaaaaaaaaaaaaaaa/);
    });

    it("puts unknown URLs under a single 'unmatched' route and skips probes/scrapes", async () => {
        await request(app).get("/no/such/thing/123").expect(404);
        await request(app).get("/healthz").expect(200);
        const text = await scrape();
        expect(text).toMatch(/route="unmatched"[^}]*status_code="404"/);
        expect(text).not.toMatch(/route="\/(healthz|metrics)"/);
        expect(text).not.toMatch(/no\/such\/thing/);
    });

    it("labels requests rejected before a route matched with their router's mount path", async () => {
        // router.use(protect) answers 401 before any route in sessionRoutes matches
        await request(app).get("/api/v1/sessions/my-sessions").expect(401);
        // unknown path inside the versioned API router
        await request(app).get("/api/v1/does-not-exist-42").expect(404);
        const text = await scrape();
        expect(text).toMatch(/route="\/api\/v1\/sessions\/\*"[^}]*status_code="401"/);
        expect(text).toMatch(/route="\/api\/v1\/\*"[^}]*status_code="404"/);
        expect(text).not.toMatch(/does-not-exist-42/);
    });

    it("records AI job duration and cache bypasses (no Redis in tests)", async () => {
        nock(GROQ).post(GROQ_PATH).reply(200, groqReply('{"title":"T","explanation":"E"}'));
        await auth(user.token)
            .post("/api/v1/ai/generate-explanation")
            .send({ question: "What is a closure?" })
            .expect(200);
        const text = await scrape();
        expect(text).toMatch(
            /ai_job_duration_seconds_count\{[^}]*mode="direct"[^}]*outcome="success"[^}]*\} [1-9]/
        );
        expect(text).toMatch(/cache_requests_total\{[^}]*cache="ai"[^}]*result="bypass"[^}]*\} [1-9]/);
    });

    it("counts failed AI jobs as outcome=error", async () => {
        nock(GROQ).post(GROQ_PATH).times(3).reply(400, { error: "bad request" });
        await auth(user.token).post("/api/v1/ai/generate-explanation").send({ question: "Q?" });
        const text = await scrape();
        expect(text).toMatch(/ai_job_duration_seconds_count\{[^}]*outcome="error"[^}]*\} [1-9]/);
    });
});
