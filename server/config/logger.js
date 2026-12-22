/**
 * Structured logger (pino).
 *
 * WHY: console.log writes free text. In production, logs are shipped to a
 * system (Loki, ELK, CloudWatch...) where you need to FILTER and SEARCH them:
 * "all errors for requestId X", "all 5xx in the last hour". That only works if
 * every line is JSON with consistent fields. pino is also one of the fastest
 * Node loggers, so it doesn't slow requests down.
 *
 * - production: one JSON object per line on stdout (containers should log to stdout)
 * - development: pino-pretty turns that JSON into readable, coloured lines
 */
const pino = require("pino");
const env = require("./env");

const logger = pino({
    level: env.isTest ? "silent" : env.LOG_LEVEL,
    base: { service: "proprep-api" },
    // Never let secrets reach the logs: they are often readable by many people.
    redact: {
        paths: [
            "req.headers.authorization",
            "req.headers.cookie",
            'res.headers["set-cookie"]',
            "*.password",
            "*.token",
        ],
        censor: "[REDACTED]",
    },
    ...(env.isDevelopment && {
        transport: {
            target: "pino-pretty",
            options: { colorize: true, translateTime: "SYS:HH:MM:ss", ignore: "pid,hostname,service" },
        },
    }),
});

module.exports = logger;
