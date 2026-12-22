const { detectImageType } = require("../../middlewares/uploadMiddleware");

const pad = (bytes) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(16)]);

describe("detectImageType (magic bytes)", () => {
    it.each([
        ["image/png", pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
        ["image/jpeg", pad([0xff, 0xd8, 0xff, 0xe0])],
        ["image/gif", pad([...Buffer.from("GIF89a")])],
        [
            "image/webp",
            Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(8)]),
        ],
    ])("recognises %s from its content", (type, buf) => {
        expect(detectImageType(buf)).toBe(type);
    });

    it("rejects a script renamed to .png (the content is what counts, not the name or the claimed type)", () => {
        expect(detectImageType(Buffer.from("<script>alert(1)</script>"))).toBeNull();
    });

    it("rejects an executable", () => {
        expect(detectImageType(pad([0x4d, 0x5a, 0x90, 0x00]))).toBeNull(); // "MZ" = Windows .exe
    });

    it("rejects empty or truncated input", () => {
        expect(detectImageType(Buffer.alloc(0))).toBeNull();
        expect(detectImageType(undefined)).toBeNull();
    });
});
