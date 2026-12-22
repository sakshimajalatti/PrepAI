const { sanitize } = require("../../middlewares/sanitize");

describe("sanitize (NoSQL injection protection)", () => {
    it("removes MongoDB operators from user input", () => {
        // The classic attack: {"email": "a@b.c", "password": {"$ne": null}} matches any password.
        expect(sanitize({ email: "a@b.c", password: { $ne: null } })).toEqual({
            email: "a@b.c",
            password: {},
        });
    });

    it("removes operators nested deep inside objects and arrays", () => {
        expect(sanitize({ a: [{ b: { $gt: "" } }, "ok"] })).toEqual({ a: [{ b: {} }, "ok"] });
    });

    it("removes dotted keys (they address nested fields in queries)", () => {
        expect(sanitize({ "profile.role": "admin", name: "x" })).toEqual({ name: "x" });
    });

    it("removes prototype-pollution keys", () => {
        const payload = JSON.parse('{"__proto__": {"isAdmin": true}, "constructor": 1, "ok": 1}');
        const clean = sanitize(payload);
        expect(Object.keys(clean)).toEqual(["ok"]);
        expect({}.isAdmin).toBeUndefined();
    });

    it("leaves normal values untouched", () => {
        const input = { name: "Ann", tags: ["a", "b"], n: 3, nested: { ok: true }, price: "$5" };
        expect(sanitize(input)).toEqual(input); // a "$" inside a VALUE is fine
    });
});
