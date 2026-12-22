const { useTestDB } = require("../helpers/db");
const { createUser, auth } = require("../helpers/factories");

useTestDB();

const mcq = (n) => ({
    question: `Question ${n}?`,
    options: ["a", "b", "c", "d"],
    correctOptionIndex: 1,
    explanation: "because",
});
const prep = { role: "Frontend Developer", experience: "1 year", topicsToFocus: "React" };

let alice;
let bob;
beforeAll(async () => {
    alice = await createUser();
    bob = await createUser();
});

describe("mock tests", () => {
    it("creates, lists, reads and deletes a mock test, owner only", async () => {
        const created = await auth(alice.token)
            .post("/api/v1/mock-tests/create")
            .send({ ...prep, questions: [mcq(1), mcq(2)] })
            .expect(201);
        const id = created.body.mockTest._id;
        expect(id).toBeDefined();

        const list = await auth(alice.token).get("/api/v1/mock-tests/my-tests").expect(200);
        expect(list.body.tests[0].questionCount).toBe(2);

        await auth(bob.token).get(`/api/v1/mock-tests/${id}`).expect(404);
        await auth(bob.token).delete(`/api/v1/mock-tests/${id}`).expect(404);

        await auth(alice.token).get(`/api/v1/mock-tests/${id}`).expect(200);
        await auth(alice.token).delete(`/api/v1/mock-tests/${id}`).expect(200);
        await auth(alice.token).get(`/api/v1/mock-tests/${id}`).expect(404);
    });

    it("rejects a MCQ without exactly 4 options (Mongoose validation -> 400)", async () => {
        const bad = { ...mcq(1), options: ["only", "two"] };
        await auth(alice.token)
            .post("/api/v1/mock-tests/create")
            .send({ ...prep, questions: [bad] })
            .expect(400);
    });
});

describe("mock interviews", () => {
    const questions = Array.from({ length: 5 }, (_, i) => `Interview question ${i + 1}?`);

    it("creates and lists a mock interview; others get 404", async () => {
        const created = await auth(alice.token)
            .post("/api/v1/mock-interviews/create")
            .send({ ...prep, questions })
            .expect(201);
        const id = created.body.mockInterview._id;
        expect(id).toBeDefined();

        const list = await auth(alice.token).get("/api/v1/mock-interviews/my-interviews").expect(200);
        expect(list.body.interviews).toHaveLength(1);

        await auth(bob.token).get(`/api/v1/mock-interviews/${id}`).expect(404);
    });

    it("requires at least 5 questions", async () => {
        await auth(alice.token)
            .post("/api/v1/mock-interviews/create")
            .send({ ...prep, questions: questions.slice(0, 2) })
            .expect(400);
    });
});
