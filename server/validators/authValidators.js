const { z, requiredText } = require("./common");

// Normalise emails (trim + lowercase) so "John@X.com " and "john@x.com" are the same user.
const email = z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .pipe(z.email("Please enter a valid email address"));

const registerSchema = z.object({
    name: requiredText("Name", 60),
    email,
    // bcrypt only uses the first 72 bytes of a password, and very long inputs
    // make hashing slow (a cheap DoS), so cap the length.
    password: z
        .string({ error: "Password is required" })
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password must be at most 72 characters"),
    profileImageUrl: z.union([z.url("Invalid image URL"), z.literal("")]).nullish(),
});

const loginSchema = z.object({
    email,
    // No min-length rule on login: accounts created under the old rules must still log in.
    password: z.string({ error: "Password is required" }).min(1, "Password is required").max(72),
});

module.exports = { registerSchema, loginSchema };
