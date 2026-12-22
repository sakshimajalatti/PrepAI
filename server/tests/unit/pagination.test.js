const mongoose = require("mongoose");
const { encodeCursor, decodeCursor } = require("../../utils/pagination");

describe("cursor encoding", () => {
    it("round-trips createdAt + _id", () => {
        const doc = { createdAt: new Date("2026-01-02T03:04:05.678Z"), _id: new mongoose.Types.ObjectId() };
        const decoded = decodeCursor(encodeCursor(doc));

        expect(decoded.createdAt.toISOString()).toBe(doc.createdAt.toISOString());
        expect(String(decoded._id)).toBe(String(doc._id));
    });

    it("is URL-safe (base64url: no + / =)", () => {
        const cursor = encodeCursor({ createdAt: new Date(), _id: new mongoose.Types.ObjectId() });
        expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it.each(["garbage", "", Buffer.from("not-a-date|123").toString("base64url")])(
        "rejects a tampered cursor %p with 400 (not a 500 crash)",
        (bad) => {
            expect(() => decodeCursor(bad)).toThrow(expect.objectContaining({ statusCode: 400 }));
        }
    );
});
