/**
 * AI endpoints with a FAKE Groq.
 *
 * nock intercepts outgoing HTTP requests at the Node level. Our real code
 * (axios -> retry -> circuit breaker -> JSON parsing) runs exactly as in
 * production, only the network response is scripted. Tests are free (no API
 * credits), fast, deterministic, and can simulate outages you could never
 * trigger on demand against the real provider.
 */
const nock = require("nock");
const { useTestDB } = require("../helpers/db");
const { createUser, auth } = require("../helpers/factories");

useTestDB();

const GROQ = "https://api.groq.com";
const GROQ_PATH = "/openai/v1/chat/completions";

// What Groq's OpenAI-compatible API returns.
const groqReply = (content) => ({ choices: [{ message: { role: "assistant", content } }] });

const prep = { role: "Backend Developer", experience: "2 years", topicsToFocus: "Node.js" };

let user;

beforeAll(async () => {
    nock.disableNetConnect(); // any un-mocked outgoing call fails the test...
    nock.enableNetConnect(/127\.0\.0\.1|localhost/); // ...except Supertest's local in-memory server
    user = await createUser();
});

afterEach(() => nock.cleanAll());
afterAll(() => nock.enableNetConnect());

describe("POST /ai/generate-questions", () => {
    it("returns the parsed questions and sends our API key to Groq", async () => {
        const scope = nock(GROQ)
            .post(GROQ_PATH)
            .matchHeader("authorization", "Bearer test-groq-key")
            .reply(200, groqReply('```json\n[{"question":"What is REST?","answer":"..."}]\n```'));

        const res = await auth(user.token)
            .post("/api/v1/ai/generate-questions")
            .send({ ...prep, numberOfQuestions: 1 })
            .expect(200);

        expect(res.body).toEqual([{ question: "What is REST?", answer: "..." }]);
        expect(scope.isDone()).toBe(true); // Groq really was called
    });

    it("rejects invalid input BEFORE spending money on an AI call", async () => {
        const scope = nock(GROQ).post(GROQ_PATH).reply(200, groqReply("[]"));
        await auth(user.token)
            .post("/api/v1/ai/generate-questions")
            .send({ ...prep, numberOfQuestions: 500 })
            .expect(400);
        expect(scope.isDone()).toBe(false); // never called
    });

    it("requires login", async () => {
        const request = require("supertest");
        await request(require("../../app")).post("/api/v1/ai/generate-questions").send(prep).expect(401);
    });

    it("retries a transient 5xx, then succeeds; the user never sees the blip", async () => {
        nock(GROQ).post(GROQ_PATH).reply(503, { error: "overloaded" });
        nock(GROQ).post(GROQ_PATH).reply(200, groqReply('[{"question":"Q","answer":"A"}]'));

        const res = await auth(user.token)
            .post("/api/v1/ai/generate-questions")
            .send({ ...prep, numberOfQuestions: 1 })
            .expect(200);
        expect(res.body).toHaveLength(1);
    });

    it("does NOT retry a 4xx from Groq (our bug, retrying can't fix it) and answers 502", async () => {
        const scope = nock(GROQ).post(GROQ_PATH).times(3).reply(400, { error: "bad request" });

        await auth(user.token)
            .post("/api/v1/ai/generate-questions")
            .send({ ...prep, numberOfQuestions: 1 })
            .expect(502);
        expect(scope.pendingMocks()).toHaveLength(1); // only 1 of the 3 allowed calls was made
    });

    it("answers 502 when the model returns something that isn't JSON, even after the repair attempt", async () => {
        nock(GROQ).post(GROQ_PATH).times(2).reply(200, groqReply("Sorry, I can't do that."));

        await auth(user.token)
            .post("/api/v1/ai/generate-questions")
            .send({ ...prep, numberOfQuestions: 1 })
            .expect(502);
    });
});

describe("POST /ai/generate-mock-interview-feedback", () => {
    it("saves feedback on the caller's own interview", async () => {
        const questions = Array.from({ length: 5 }, (_, i) => `Q${i}?`);
        const { body } = await auth(user.token)
            .post("/api/v1/mock-interviews/create")
            .send({ ...prep, questions });
        const interviewId = body.mockInterview._id;

        nock(GROQ).post(GROQ_PATH).reply(200, groqReply('{"overallScore": 7, "summary": "good"}'));

        const res = await auth(user.token)
            .post("/api/v1/ai/generate-mock-interview-feedback")
            .send({ interviewId, qaPairs: [{ question: "Q0?", userAnswer: "my answer" }] })
            .expect(200);
        expect(res.body.feedback.overallScore).toBe(7);
    });

    it("404 for someone else's interview, without calling the AI", async () => {
        const questions = Array.from({ length: 5 }, (_, i) => `Q${i}?`);
        const { body } = await auth(user.token)
            .post("/api/v1/mock-interviews/create")
            .send({ ...prep, questions });
        const intruder = await createUser();
        const scope = nock(GROQ).post(GROQ_PATH).reply(200, groqReply("{}"));

        await auth(intruder.token)
            .post("/api/v1/ai/generate-mock-interview-feedback")
            .send({ interviewId: body.mockInterview._id, qaPairs: [{ question: "Q0?", userAnswer: "x" }] })
            .expect(404);
        expect(scope.isDone()).toBe(false);
    });
});

describe("POST /ai/generate-study-material", () => {
    it("404 for someone else's mock test, without calling the AI", async () => {
        const mcq = { question: "Q?", options: ["a", "b", "c", "d"], correctOptionIndex: 0 };
        const { body } = await auth(user.token)
            .post("/api/v1/mock-tests/create")
            .send({ ...prep, questions: [mcq] });
        const intruder = await createUser();
        const scope = nock(GROQ).post(GROQ_PATH).reply(200, groqReply("{}"));

        await auth(intruder.token)
            .post("/api/v1/ai/generate-study-material")
            .send({ sourceType: "mock-test", sourceId: body.mockTest._id, answers: {} })
            .expect(404);
        expect(scope.isDone()).toBe(false);
    });
});

describe("AI response normalisation (never trust LLM output blindly)", () => {
    it("generate-mock-test drops malformed MCQs and keeps the valid ones", async () => {
        const reply = JSON.stringify([
            { question: "Good?", options: ["a", "b", "c", "d"], correctOptionIndex: 2, explanation: "x" },
            { question: "Only 3 options", options: ["a", "b", "c"], correctOptionIndex: 0 },
            { question: "Index out of range", options: ["a", "b", "c", "d"], correctOptionIndex: 9 },
        ]);
        nock(GROQ).post(GROQ_PATH).reply(200, groqReply(reply));

        const res = await auth(user.token)
            .post("/api/v1/ai/generate-mock-test")
            .send({ ...prep, numberOfQuestions: 3 })
            .expect(200);
        expect(res.body).toHaveLength(1);
        expect(res.body[0]).toMatchObject({ question: "Good?", correctOptionIndex: 2 });
    });

    it("generate-mock-test answers 502 when NO question is usable", async () => {
        nock(GROQ).post(GROQ_PATH).reply(200, groqReply('[{"question":"bad","options":[]}]'));
        await auth(user.token)
            .post("/api/v1/ai/generate-mock-test")
            .send({ ...prep, numberOfQuestions: 1 })
            .expect(502);
    });

    it("generate-mock-interview-questions clamps the count to 5..8", async () => {
        const many = JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ question: `Q${i}?` })));
        nock(GROQ).post(GROQ_PATH).reply(200, groqReply(many));

        const res = await auth(user.token)
            .post("/api/v1/ai/generate-mock-interview-questions")
            .send({ ...prep, numberOfQuestions: 20 })
            .expect(200);
        expect(res.body).toHaveLength(8);
    });

    it("generate-study-material builds and saves material for the caller's mock test", async () => {
        const mcq = { question: "Q?", options: ["a", "b", "c", "d"], correctOptionIndex: 0 };
        const { body } = await auth(user.token)
            .post("/api/v1/mock-tests/create")
            .send({ ...prep, questions: [mcq] });
        const material = {
            summary: "Revise the basics",
            focusAreas: [
                {
                    topic: "Event loop",
                    reason: "missed Q1",
                    resources: [
                        { type: "youtube", title: "Event loop explained", searchQuery: "node event loop" },
                        { type: "article", title: "Unsafe link", url: "javascript:alert(1)" }, // must be neutralised
                    ],
                },
                { topic: "No resources -> dropped", resources: [] },
            ],
        };
        nock(GROQ)
            .post(GROQ_PATH)
            .reply(200, groqReply(JSON.stringify(material)));

        const res = await auth(user.token)
            .post("/api/v1/ai/generate-study-material")
            .send({ sourceType: "mock-test", sourceId: body.mockTest._id, answers: { 0: 1 } })
            .expect(200);
        const { focusAreas } = res.body.studyMaterial;
        expect(focusAreas).toHaveLength(1);
        expect(focusAreas[0].resources[0].url).toMatch(/^https:\/\/www\.youtube\.com\//);
        expect(focusAreas[0].resources[1].url).toMatch(/^https:\/\//); // the javascript: URL was replaced

        const saved = await auth(user.token).get(`/api/v1/mock-tests/${body.mockTest._id}`).expect(200);
        expect(saved.body.mockTest?.studyMaterial ?? saved.body.studyMaterial).toBeTruthy();
    });
});
