/**
 * Centralised, validated configuration.
 *
 * WHY: process.env values are untyped strings that may be missing or wrong.
 * Reading them all over the codebase means a typo or a missing variable only
 * blows up when some request finally hits that code path (maybe days later, in
 * production). Instead we validate EVERYTHING once at startup and crash
 * immediately with a readable message ("fail fast").
 *
 * Every other file should `require('./config/env')` instead of touching
 * process.env directly.
 */
const path = require("path");
const { z } = require("zod");

// quiet: true stops dotenv v17 from printing its banner on every start.
// In Docker/Kubernetes there is no .env file; variables come from the
// environment itself and dotenv silently does nothing.
// Tests (Phase 4) never read .env: they must be HERMETIC, i.e. give the same
// result on every machine, whatever your personal .env contains
// (tests/setup/env.js sets everything they need).
if (process.env.NODE_ENV !== "test") {
    require("dotenv").config({ path: path.resolve(__dirname, "..", ".env"), quiet: true });
}

const envSchema = z
    .object({
        NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
        PORT: z.coerce.number().int().positive().default(8000),

        MONGO_URI: z.string().min(1, "MONGO_URI is required"),

        JWT_SECRET: z.string().min(1, "JWT_SECRET is required"),
        JWT_REFRESH_SECRET: z.string().min(1, "JWT_REFRESH_SECRET is required"),
        JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
        JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),

        // Refresh-cookie flags (Phase 5). Defaults: dev = lax + not secure,
        // production = none + secure (frontend and API on different domains).
        // Behind the Docker nginx the site is SAME-ORIGIN, so "strict" works,
        // and COOKIE_SECURE=false is needed if you serve it over plain http
        // on your LAN (browsers drop Secure cookies on http, except localhost).
        COOKIE_SECURE: z.stringbool().optional(),
        COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).optional(),

        // "http://a.com, https://b.com/" -> ["http://a.com", "https://b.com"]
        CORS_ORIGINS: z
            .string()
            .default("http://localhost:5173")
            .transform((value) =>
                value
                    .split(",")
                    .map((origin) => origin.trim().replace(/\/$/, ""))
                    .filter(Boolean)
            ),

        LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

        GROQ_API_KEY: z.string().min(1, "GROQ_API_KEY is required"),
        GROQ_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
        SARVAM_API_KEY: z.string().optional(),

        // ---------- Body Language Analysis Service (Phase 1/2) ----------
        BODY_LANGUAGE_SERVICE_URL: z.string().default("http://127.0.0.1:8100"),
        BODY_LANGUAGE_TIMEOUT_MS: z.coerce.number().int().positive().default(8_000),
        BODY_LANGUAGE_AUTO_START: z.stringbool().optional(),

        // ---------- Redis (Phase 3) ----------
        // Optional: without it the app still runs (in-memory rate limits, no
        // cache, AI calls made directly instead of through the queue).
        REDIS_URL: z.string().optional(),

        // ---------- Abuse protection / cost control ----------
        AI_DAILY_QUOTA: z.coerce.number().int().positive().default(50),
        AI_PER_MINUTE: z.coerce.number().int().positive().default(10),

        // ---------- Background jobs (BullMQ) ----------
        AI_CONCURRENCY: z.coerce.number().int().positive().default(4),
        // z.stringbool turns "true"/"false"/"1"/"0" into a real boolean.
        RUN_WORKER_IN_PROCESS: z.stringbool().default(true),

        // ---------- File storage ----------
        // local = server/uploads on disk; s3 = any S3-compatible store (self-hosted RustFS)
        STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
        // Where the local driver writes files. Tests point it at a temp folder.
        // On Vercel (VERCEL=1 is set automatically) only /tmp is writable, and it's
        // wiped between cold starts: use STORAGE_DRIVER=s3 there for lasting uploads.
        UPLOAD_DIR: z
            .string()
            .default(process.env.VERCEL ? "/tmp/uploads" : path.resolve(__dirname, "..", "uploads")),
        S3_ENDPOINT: z.string().optional(), // e.g. http://localhost:9000 (RustFS from docker-compose)
        S3_REGION: z.string().default("us-east-1"), // self-hosted stores ignore it, the SDK requires one
        S3_BUCKET: z.string().default("proprep-uploads"),
        S3_ACCESS_KEY: z.string().optional(),
        S3_SECRET_KEY: z.string().optional(),
    })
    .superRefine((env, ctx) => {
        // Cross-field rule: S3 storage needs its connection settings.
        if (env.STORAGE_DRIVER === "s3") {
            for (const key of ["S3_ENDPOINT", "S3_ACCESS_KEY", "S3_SECRET_KEY"]) {
                if (!env[key]) {
                    ctx.addIssue({
                        code: "custom",
                        path: [key],
                        message: "is required when STORAGE_DRIVER=s3",
                    });
                }
            }
        }

        // Stricter rules only in production so local dev stays easy.
        if (env.NODE_ENV !== "production") return;

        for (const key of ["JWT_SECRET", "JWT_REFRESH_SECRET"]) {
            if (env[key].length < 32) {
                ctx.addIssue({
                    code: "custom",
                    path: [key],
                    message: "must be at least 32 characters in production",
                });
            }
        }
        if (env.JWT_SECRET === env.JWT_REFRESH_SECRET) {
            ctx.addIssue({
                code: "custom",
                path: ["JWT_REFRESH_SECRET"],
                message: "must be different from JWT_SECRET",
            });
        }
    });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    // The logger itself depends on this config, so plain console is used here.
    console.error("\n❌ Invalid environment configuration:");
    for (const issue of parsed.error.issues) {
        console.error(`   - ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    console.error("\nSee server/.env.example for the full list of variables.\n");
    process.exit(1);
}

const isProduction = parsed.data.NODE_ENV === "production";
const cookieSecure = parsed.data.COOKIE_SECURE ?? isProduction;
const cookieSameSite = parsed.data.COOKIE_SAMESITE ?? (isProduction ? "none" : "lax");

// Browsers reject SameSite=None cookies that aren't Secure: refresh would silently break.
if (cookieSameSite === "none" && !cookieSecure) {
    console.error("\n❌ Invalid environment configuration:");
    console.error("   - COOKIE_SAMESITE=none requires COOKIE_SECURE=true (use lax or strict instead)\n");
    process.exit(1);
}

const env = Object.freeze({
    ...parsed.data,
    COOKIE_SECURE: cookieSecure,
    COOKIE_SAMESITE: cookieSameSite,
    BODY_LANGUAGE_AUTO_START: parsed.data.BODY_LANGUAGE_AUTO_START ?? parsed.data.NODE_ENV === "development",
    isProduction,
    isDevelopment: parsed.data.NODE_ENV === "development",
    isTest: parsed.data.NODE_ENV === "test",
});

module.exports = env;
