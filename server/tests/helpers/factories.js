/**
 * Test data builders. Small helpers like these keep each test focused on the
 * ONE thing it checks instead of 20 lines of setup.
 */
const crypto = require("crypto");
const request = require("supertest");
const app = require("../../app");

const uniqueEmail = () => `user-${crypto.randomUUID()}@test.dev`;

/** Registers a user through the real API. Returns { token, user, email, password, cookie }. */
const createUser = async (overrides = {}) => {
    const body = { name: "Test User", email: uniqueEmail(), password: "Password123!", ...overrides };
    const res = await request(app).post("/api/v1/auth/register").send(body).expect(201);
    return {
        token: res.body.token,
        user: res.body,
        email: body.email,
        password: body.password,
        cookie: res.headers["set-cookie"],
    };
};

const sessionPayload = (overrides = {}) => ({
    role: "Backend Developer",
    experience: "2 years",
    topicsToFocus: "Node.js, MongoDB",
    description: "test session",
    questions: [
        { question: "What is the event loop?", answer: "..." },
        { question: "What is an index?", answer: "..." },
    ],
    ...overrides,
});

/** Shorthand for an authenticated request: auth(token).get("/api/v1/...") */
const auth = (token) => {
    const agent = request(app);
    const wrap = (method) => (url) => agent[method](url).set("Authorization", `Bearer ${token}`);
    return { get: wrap("get"), post: wrap("post"), put: wrap("put"), delete: wrap("delete") };
};

module.exports = { uniqueEmail, createUser, sessionPayload, auth };
