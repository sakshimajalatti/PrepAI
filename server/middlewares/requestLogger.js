/**
 * HTTP request logging + request IDs.
 *
 * WHY a request ID: when 50 requests are running at once, their log lines are
 * interleaved. Tagging every line with the same `reqId` lets you pull out the
 * full story of ONE request. We also send it back in the `X-Request-Id`
 * response header and in error bodies, so a user's bug report ("it failed,
 * requestId abc-123") maps straight to the server logs.
 *
 * If a proxy/load balancer already set X-Request-Id we reuse it, so the same ID
 * follows the request across services (the basis of distributed tracing).
 *
 * pino-http also attaches `req.log`: a child logger that automatically includes
 * the reqId. Use `req.log.info(...)` inside handlers instead of console.log.
 */
const crypto = require("crypto");
const pinoHttp = require("pino-http");
const logger = require("../config/logger");

const SILENT_PATHS = new Set(["/healthz", "/readyz", "/metrics"]); // probes + Prometheus scrapes: too noisy

const requestLogger = pinoHttp({
    logger,
    genReqId: (req, res) => {
        const incoming = req.headers["x-request-id"];
        const id =
            typeof incoming === "string" && incoming.length > 0 && incoming.length <= 100
                ? incoming
                : crypto.randomUUID();
        res.setHeader("X-Request-Id", id);
        return id;
    },
    customLogLevel: (req, res, err) => {
        if (err || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
    },
    customSuccessMessage: (req, res, responseTime) =>
        `${req.method} ${req.originalUrl} -> ${res.statusCode} (${Math.round(responseTime)}ms)`,
    customErrorMessage: (req, res) => `${req.method} ${req.originalUrl} -> ${res.statusCode}`,
    autoLogging: { ignore: (req) => SILENT_PATHS.has(req.url) },
    // Keep each log line small: we don't need every header of every request.
    serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
    },
});

module.exports = requestLogger;
