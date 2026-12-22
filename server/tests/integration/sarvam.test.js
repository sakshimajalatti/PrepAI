/** Speech-to-text proxy to Sarvam, with a fake Sarvam (nock). */
process.env.SARVAM_API_KEY = "test-sarvam-key";

const nock = require("nock");
const { useTestDB } = require("../helpers/db");
const { createUser, auth } = require("../helpers/factories");

useTestDB();

const SARVAM = "https://api.sarvam.ai";
const audio = Buffer.from("fake-webm-audio-bytes");
let user;

beforeAll(async () => {
    nock.disableNetConnect();
    nock.enableNetConnect(/127\.0\.0\.1|localhost/);
    user = await createUser();
});
afterEach(() => nock.cleanAll());
afterAll(() => nock.enableNetConnect());

const stt = () =>
    auth(user.token)
        .post("/api/v1/sarvam/stt")
        .attach("audio", audio, { filename: "a.webm", contentType: "audio/webm" });

describe("POST /sarvam/stt", () => {
    it("forwards the audio with our API key and returns the transcript", async () => {
        nock(SARVAM)
            .post("/speech-to-text")
            .matchHeader("api-subscription-key", "test-sarvam-key")
            .reply(200, { transcript: "hello world" });

        const res = await stt().expect(200);
        expect(res.body.transcript).toBe("hello world");
    });

    it("understands alternative response shapes (segments)", async () => {
        nock(SARVAM)
            .post("/speech-to-text")
            .reply(200, { segments: [{ text: "part one" }, { text: "part two" }] });
        const res = await stt().expect(200);
        expect(res.body.transcript).toBe("part one part two");
    });

    it("502 when no transcript can be extracted", async () => {
        nock(SARVAM).post("/speech-to-text").reply(200, { something: "else" });
        await stt().expect(502);
    });

    it("retries once on a transient 5xx", async () => {
        nock(SARVAM).post("/speech-to-text").reply(503);
        nock(SARVAM).post("/speech-to-text").reply(200, { text: "second try" });
        const res = await stt().expect(200);
        expect(res.body.transcript).toBe("second try");
    });

    it("400 without a file; 400 for a non-audio file", async () => {
        await auth(user.token).post("/api/v1/sarvam/stt").expect(400);
        await auth(user.token)
            .post("/api/v1/sarvam/stt")
            .attach("audio", Buffer.from("x"), { filename: "x.png", contentType: "image/png" })
            .expect(400);
    });

    it("TTS is disabled server-side (410 Gone)", async () => {
        await auth(user.token).post("/api/v1/sarvam/tts").expect(410);
    });
});
