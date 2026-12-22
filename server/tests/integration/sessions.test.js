const mongoose = require("mongoose");
const { useTestDB } = require("../helpers/db");
const { createUser, sessionPayload, auth } = require("../helpers/factories");

useTestDB();

let alice;
let bob;

beforeAll(async () => {
    alice = await createUser({ name: "Alice" });
    bob = await createUser({ name: "Bob" });
});

describe("sessions CRUD", () => {
    it("creates a session with its questions (201)", async () => {
        const res = await auth(alice.token)
            .post("/api/v1/sessions/create")
            .send(sessionPayload())
            .expect(201);
        expect(res.body.session.questions).toHaveLength(2);
    });

    it("returns the full session with questions to its owner", async () => {
        const { body } = await auth(alice.token).post("/api/v1/sessions/create").send(sessionPayload());
        const res = await auth(alice.token).get(`/api/v1/sessions/${body.session._id}`).expect(200);
        expect(res.body.session.questions[0]).toHaveProperty("question");
    });

    it("400 for a malformed id (validation), 404 for a well-formed id that doesn't exist", async () => {
        await auth(alice.token).get("/api/v1/sessions/not-an-id").expect(400);
        await auth(alice.token).get(`/api/v1/sessions/${new mongoose.Types.ObjectId()}`).expect(404);
    });
});

describe("IDOR protection (users can't touch each other's data)", () => {
    let aliceSessionId;
    let aliceQuestionId;

    beforeAll(async () => {
        const { body } = await auth(alice.token).post("/api/v1/sessions/create").send(sessionPayload());
        aliceSessionId = body.session._id;
        aliceQuestionId = body.session.questions[0];
    });

    // 404 (not 403) so Bob can't even learn that the id exists.
    it("Bob cannot read Alice's session (404)", async () => {
        await auth(bob.token).get(`/api/v1/sessions/${aliceSessionId}`).expect(404);
    });

    it("Bob cannot delete Alice's session (404), and it still exists", async () => {
        await auth(bob.token).delete(`/api/v1/sessions/${aliceSessionId}`).expect(404);
        await auth(alice.token).get(`/api/v1/sessions/${aliceSessionId}`).expect(200);
    });

    it("Bob cannot pin, annotate or add to Alice's questions/session", async () => {
        await auth(bob.token).post(`/api/v1/questions/${aliceQuestionId}/pin`).expect(404);
        await auth(bob.token)
            .post(`/api/v1/questions/${aliceQuestionId}/note`)
            .send({ note: "hacked" })
            .expect(404);
        await auth(bob.token)
            .post("/api/v1/questions/add")
            .send({ sessionId: aliceSessionId, questions: [{ question: "injected?" }] })
            .expect(404);
    });

    it("Alice can pin and annotate her own question", async () => {
        const pin = await auth(alice.token).post(`/api/v1/questions/${aliceQuestionId}/pin`).expect(200);
        expect(pin.body.question.isPinned).toBe(true);
        const note = await auth(alice.token)
            .post(`/api/v1/questions/${aliceQuestionId}/note`)
            .send({ note: "remember" })
            .expect(200);
        expect(note.body.question.note).toBe("remember");
    });
});

describe("GET /sessions/my-sessions (cursor pagination + projection)", () => {
    let carol;

    beforeAll(async () => {
        carol = await createUser({ name: "Carol" });
        // 5 sessions created one after another
        for (let i = 1; i <= 5; i += 1) {
            await auth(carol.token)
                .post("/api/v1/sessions/create")
                .send(sessionPayload({ role: `Role ${i}` }));
        }
    });

    it("pages through all items exactly once, newest first", async () => {
        const seen = [];
        let cursor;
        let pages = 0;
        do {
            const url = `/api/v1/sessions/my-sessions?limit=2${cursor ? `&cursor=${cursor}` : ""}`;
            const { body } = await auth(carol.token).get(url).expect(200);
            seen.push(...body.sessions.map((s) => s.role));
            cursor = body.pageInfo.nextCursor;
            pages += 1;
        } while (cursor);

        expect(pages).toBe(3); // 2 + 2 + 1
        expect(seen).toEqual(["Role 5", "Role 4", "Role 3", "Role 2", "Role 1"]); // no duplicates, no gaps
    });

    it("returns a questionCount instead of the full questions array", async () => {
        const { body } = await auth(carol.token).get("/api/v1/sessions/my-sessions?limit=1").expect(200);
        expect(body.sessions[0].questionCount).toBe(2);
        expect(body.sessions[0]).not.toHaveProperty("questions");
    });

    it("only lists the caller's own sessions", async () => {
        const { body } = await auth(bob.token).get("/api/v1/sessions/my-sessions").expect(200);
        expect(body.sessions).toHaveLength(0);
    });

    it("400 for a tampered cursor or an oversized limit", async () => {
        await auth(carol.token).get("/api/v1/sessions/my-sessions?cursor=garbage").expect(400);
        await auth(carol.token).get("/api/v1/sessions/my-sessions?limit=1000").expect(400);
    });
});
