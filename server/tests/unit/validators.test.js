const { registerSchema, loginSchema } = require("../../validators/authValidators");
const { paginationQuery, objectId } = require("../../validators/common");
const { generateQuestionsSchema } = require("../../validators/aiValidators");

describe("auth validators", () => {
    it("normalises email (trim + lowercase) so duplicates can't sneak in", () => {
        const out = registerSchema.parse({ name: "A", email: "  John@Example.COM ", password: "longenough" });
        expect(out.email).toBe("john@example.com");
    });

    it("enforces password length 8..72 (bcrypt only uses 72 bytes)", () => {
        expect(registerSchema.safeParse({ name: "A", email: "a@b.co", password: "short" }).success).toBe(
            false
        );
        expect(
            registerSchema.safeParse({ name: "A", email: "a@b.co", password: "x".repeat(73) }).success
        ).toBe(false);
    });

    it("rejects an object where a string is expected (blocks {$ne: null} payloads too)", () => {
        expect(loginSchema.safeParse({ email: "a@b.co", password: { $ne: null } }).success).toBe(false);
    });
});

describe("common validators", () => {
    it("caps the page size so ?limit=1000000 can't bring back an unbounded query", () => {
        expect(paginationQuery.safeParse({ limit: "1000000" }).success).toBe(false);
        expect(paginationQuery.parse({})).toEqual({ limit: 12 });
        expect(paginationQuery.parse({ limit: "5" }).limit).toBe(5); // query strings are coerced
    });

    it("accepts only 24-hex ObjectIds", () => {
        expect(objectId.safeParse("507f1f77bcf86cd799439011").success).toBe(true);
        expect(objectId.safeParse("../../etc/passwd").success).toBe(false);
    });

    it("caps AI input sizes (cost control: you pay per prompt token)", () => {
        const base = { role: "dev", experience: "1y", topicsToFocus: "js" };
        expect(generateQuestionsSchema.safeParse({ ...base, numberOfQuestions: 21 }).success).toBe(false);
        expect(
            generateQuestionsSchema.safeParse({ ...base, role: "x".repeat(101), numberOfQuestions: 5 })
                .success
        ).toBe(false);
    });
});
