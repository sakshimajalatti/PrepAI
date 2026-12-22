const request = require("supertest");
const app = require("../../app");
const User = require("../../models/user");
const { useTestDB } = require("../helpers/db");
const { createUser, uniqueEmail } = require("../helpers/factories");

useTestDB();

const REGISTER = "/api/v1/auth/register";
const LOGIN = "/api/v1/auth/login";
const REFRESH = "/api/v1/auth/refresh";
const LOGOUT = "/api/v1/auth/logout";
const PROFILE = "/api/v1/auth/profile";

// Pulls "refreshToken=..." out of a Set-Cookie header so it can be sent back.
const refreshCookieFrom = (res) => res.headers["set-cookie"].find((c) => c.startsWith("refreshToken="));

describe("POST /auth/register", () => {
    it("creates a user, returns an access token and sets an httpOnly refresh cookie", async () => {
        const res = await request(app)
            .post(REGISTER)
            .send({ name: "Ann", email: uniqueEmail(), password: "Password123!" })
            .expect(201);

        expect(res.body.token).toEqual(expect.any(String));
        expect(res.body.password).toBeUndefined(); // never leak the hash

        const cookie = refreshCookieFrom(res);
        expect(cookie).toMatch(/HttpOnly/i);
        expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
    });

    it("stores a bcrypt hash, never the plain password", async () => {
        const { email } = await createUser({ password: "MyPlainPassword1" });
        const stored = await User.findOne({ email }).select("+password");
        expect(stored.password).toMatch(/^\$2[aby]\$12\$/); // bcrypt, cost 12
    });

    it("rejects a duplicate email regardless of letter case (409)", async () => {
        const { email } = await createUser();
        const res = await request(app)
            .post(REGISTER)
            .send({ name: "Dup", email: email.toUpperCase(), password: "Password123!" })
            .expect(409);
        expect(res.body).toMatchObject({ success: false, message: "User already exists" });
    });

    it("returns 400 with a clear message for invalid input", async () => {
        const res = await request(app)
            .post(REGISTER)
            .send({ name: "A", email: "not-an-email", password: "x" })
            .expect(400);
        expect(res.body.code).toBe("VALIDATION_ERROR");
        expect(res.body.requestId).toEqual(expect.any(String)); // every error is traceable in the logs
    });
});

describe("POST /auth/login", () => {
    it("logs in with the right password", async () => {
        const { email, password } = await createUser();
        const res = await request(app).post(LOGIN).send({ email, password }).expect(200);
        expect(res.body.token).toEqual(expect.any(String));
    });

    it("gives the SAME answer for a wrong password and an unknown email (no account enumeration)", async () => {
        const { email } = await createUser();
        const wrongPassword = await request(app)
            .post(LOGIN)
            .send({ email, password: "wrong-password" })
            .expect(401);
        const unknownEmail = await request(app)
            .post(LOGIN)
            .send({ email: uniqueEmail(), password: "wrong-password" })
            .expect(401);

        expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
        expect(wrongPassword.body.code).toBe("INVALID_CREDENTIALS");
    });

    it("blocks the NoSQL injection login bypass ({ password: { $ne: null } })", async () => {
        const { email } = await createUser();
        const res = await request(app)
            .post(LOGIN)
            .send({ email, password: { $ne: null } });
        expect(res.status).toBe(400);
        expect(res.body.token).toBeUndefined();
    });
});

describe("protected routes", () => {
    it("401 NO_TOKEN without a token", async () => {
        const res = await request(app).get(PROFILE).expect(401);
        expect(res.body.code).toBe("NO_TOKEN");
    });

    it("401 INVALID_TOKEN for a forged token", async () => {
        const res = await request(app).get(PROFILE).set("Authorization", "Bearer abc.def.ghi").expect(401);
        expect(res.body.code).toBe("INVALID_TOKEN");
    });

    it("rejects a REFRESH token used as an access token (different secrets)", async () => {
        const { cookie } = await createUser();
        const refreshToken = cookie
            .find((c) => c.startsWith("refreshToken="))
            .split(";")[0]
            .split("=")[1];
        await request(app).get(PROFILE).set("Authorization", `Bearer ${refreshToken}`).expect(401);
    });

    it("returns the profile without password or tokenVersion", async () => {
        const { token, email } = await createUser();
        const res = await request(app).get(PROFILE).set("Authorization", `Bearer ${token}`).expect(200);
        expect(res.body.email).toBe(email);
        expect(res.body).not.toHaveProperty("password");
        expect(res.body).not.toHaveProperty("tokenVersion");
    });
});

describe("refresh token rotation & logout", () => {
    it("exchanges the refresh cookie for a new access token AND a new refresh cookie", async () => {
        const { cookie } = await createUser();
        const res = await request(app).post(REFRESH).set("Cookie", cookie).expect(200);
        expect(res.body.token).toEqual(expect.any(String));
        expect(refreshCookieFrom(res)).toBeDefined();
    });

    it("401 without a refresh cookie", async () => {
        await request(app).post(REFRESH).expect(401);
    });

    it("logout revokes every refresh token issued before it (tokenVersion)", async () => {
        const { cookie } = await createUser();
        await request(app).post(LOGOUT).set("Cookie", cookie).expect(200);

        // The OLD cookie (e.g. stolen earlier) no longer works.
        await request(app).post(REFRESH).set("Cookie", cookie).expect(401);
    });
});
