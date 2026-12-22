/**
 * Builds and configures the Express app, but does NOT start listening.
 *
 * WHY split app.js from server.js: tests (Phase 4, Supertest) can import the
 * app and send requests to it in memory, without opening a port or touching
 * process signals. server.js handles the "running process" concerns: DB
 * connection, listen(), graceful shutdown.
 *
 * MIDDLEWARE ORDER MATTERS: each request flows top to bottom.
 */
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const env = require("./config/env");
const requestLogger = require("./middlewares/requestLogger");
const { sanitizeRequest } = require("./middlewares/sanitize");
const { notFound, errorHandler } = require("./middlewares/errorHandler");
const AppError = require("./utils/AppError");
const healthRoutes = require("./routes/healthRoutes");
const { limit } = require("./middlewares/rateLimiter");
const apiRoutes = require("./routes");
const storage = require("./services/storage");
const metricsMiddleware = require("./middlewares/metrics");
const { register } = require("./services/metrics");

const app = express();

// In production the app sits behind a proxy (Vercel, Nginx, a k8s Ingress). The
// proxy terminates HTTPS and forwards plain HTTP. Without this setting
// req.protocol says "http" and req.ip is the proxy's IP. "1" = trust exactly
// one proxy hop. (Rate limiting by IP in Phase 3 depends on this too.)
app.set("trust proxy", 1);

// 1. Log every request (and attach req.id + req.log) FIRST, so everything after it can use them.
app.use(requestLogger);

// 1b. Time every request for Prometheus (http_request_duration_seconds).
app.use(metricsMiddleware);

// Prometheus scrape endpoint. INTERNAL ONLY: neither the Ingress nor the web
// nginx routes /metrics, so it's reachable only inside the cluster (Prometheus
// scrapes the pod IP directly). Registered before CORS/rate limiting so a
// scrape is never throttled or rejected.
app.get("/metrics", async (req, res) => {
    res.set("Content-Type", register.contentType);
    res.end(await register.metrics());
});

// 2. Security headers. helmet sets about 15 headers: no MIME sniffing,
//    clickjacking protection (X-Frame-Options), HSTS, removes X-Powered-By
//    (which tells attackers you run Express), and more.
//    crossOriginResourcePolicy: "cross-origin" lets the frontend (on another
//    domain) display images served from /uploads.
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

// 3. CORS: which websites' JavaScript may call this API from a browser.
//    "*" (what we had) means ANY website can. It's also incompatible with
//    cookies: browsers refuse credentials: true when origin is "*". So we
//    allow-list our own frontend(s) from the CORS_ORIGINS env variable.
app.use(
    cors({
        origin(origin, callback) {
            // No Origin header = not a browser cross-site request (curl, server-to-server, health probes).
            if (!origin || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
            callback(AppError.forbidden(`Origin ${origin} is not allowed by CORS`));
        },
        credentials: true, // allow the refresh-token cookie
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
        exposedHeaders: ["X-Request-Id"],
        maxAge: 600, // browsers cache the preflight (OPTIONS) answer for 10 min
    })
);

// 4. Body parsing WITH size limits. Without a limit, a client can send a huge
//    JSON body that the server tries to buffer and parse, eating memory and CPU.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(cookieParser());

// 5. Strip MongoDB operators ($ne, $gt...) from user input.
app.use(sanitizeRequest);

// 6. Health checks (outside /api: infrastructure endpoints, not part of the API contract).
app.use(healthRoutes);

// 7. Global rate limit for the whole API (stricter per-route limits live in the route files).
app.use("/api", limit("global"));

// 8. Versioned API.
app.use("/api/v1", apiRoutes);

// Old un-versioned paths keep working for now (e.g. an old cached frontend
// build), but announce that they're deprecated. Remove once nothing uses them.
app.use(
    "/api",
    (req, res, next) => {
        res.setHeader("Deprecation", "true");
        res.setHeader("Link", '</api/v1>; rel="successor-version"');
        next();
    },
    apiRoutes
);

// 9. Uploaded files.
// Served from whichever storage driver is active (local disk or S3-compatible storage), so
// image URLs look the same either way. Keys are server-generated
// (timestamp-uuid.ext); anything else is rejected, which also blocks path
// traversal like /uploads/..%2F..%2Fserver.js
// (Also matches older uploads such as 1759785060359-Elon.png. No dots or slashes in the name.)
const UPLOAD_KEY = /^[\w-]+\.(jpe?g|png|gif|webp)$/i;
app.get("/uploads/:key", async (req, res) => {
    if (!UPLOAD_KEY.test(req.params.key)) throw AppError.notFound("File not found");

    const file = await storage.stream(req.params.key);
    if (!file) throw AppError.notFound("File not found");

    if (file.contentType) res.type(file.contentType);
    else res.type(req.params.key.split(".").pop()); // local files: type from the extension
    // Keys are unique and never overwritten, so browsers may cache them "forever".
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    file.stream.on("error", (err) => req.log.error({ err }, "upload stream failed"));
    file.stream.pipe(res);
});

app.get("/", (req, res) => {
    res.send(`ProPrep API is running (${env.NODE_ENV})`);
});

// 10. Nothing matched -> 404. Then the error handler, which must be registered LAST.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
