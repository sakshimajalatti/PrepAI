/**
 * Process entry point: connect to the DB, start the HTTP server, and shut
 * down gracefully.
 *
 * GRACEFUL SHUTDOWN, WHY: when you redeploy (Docker, Kubernetes, any host),
 * the old process gets SIGTERM. If it exits immediately, every in-flight
 * request (say a 20-second AI generation) dies with a connection error.
 * Instead we:
 *   1. mark ourselves "not ready" (/readyz -> 503) so no new traffic arrives
 *   2. stop accepting new connections (server.close)
 *   3. let in-flight requests finish
 *   4. close the DB connection cleanly
 *   5. exit, or force-exit after a timeout so a hung request can't block forever.
 * Kubernetes waits 30s by default (terminationGracePeriodSeconds) before
 * SIGKILL, so our 25s timeout fits inside that window.
 */
const env = require("./config/env"); // first: validates config, exits if invalid
const logger = require("./config/logger");
const { connectDB, disconnectDB } = require("./config/db");
const { connectRedis, disconnectRedis } = require("./config/redis");
const { initRateLimiters } = require("./middlewares/rateLimiter");
const { initAIQueue, startAIWorker, closeAIQueue } = require("./services/queue/aiQueue");
const { initStorage } = require("./services/storage");
const { startBodyLanguageService, stopBodyLanguageService } = require("./services/bodyLanguageProcess");
const app = require("./app");

const SHUTDOWN_TIMEOUT_MS = 25_000;

// Last-resort safety nets. After an uncaught exception the process is in an
// unknown state, so the only safe thing is to log and exit; the orchestrator
// (Docker restart policy / Kubernetes) starts a fresh one.
process.on("unhandledRejection", (reason) => {
    logger.fatal({ err: reason }, "Unhandled promise rejection");
    process.exit(1);
});
process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "Uncaught exception");
    process.exit(1);
});

const start = async () => {
    // STARTUP ORDER: dependencies first, then open the port. No point
    // accepting requests we can't serve.
    await connectDB(); // required: throws (and exits) if unavailable
    await connectRedis(); // optional: degraded mode if unavailable
    initRateLimiters(); // needs to know whether Redis is up (Redis vs memory store)
    await initStorage(); // creates the storage bucket / uploads folder if missing
    if (await initAIQueue()) {
        if (env.RUN_WORKER_IN_PROCESS) startAIWorker(); // simple single-server setup
    }

    const server = app.listen(env.PORT, () => {
        logger.info(`Server listening on port ${env.PORT} (${env.NODE_ENV})`);
        startBodyLanguageService(); // optional dev helper: auto-starts local MediaPipe service
    });

    // Keep idle connections open longer than a typical load balancer's idle
    // timeout (60s), otherwise the LB may reuse a socket Node just closed and
    // the user gets a random 502.
    server.keepAliveTimeout = 65_000;
    server.headersTimeout = 66_000;

    let shuttingDown = false;

    const shutdown = (signal) => {
        if (shuttingDown) return;
        shuttingDown = true;
        logger.info({ signal }, "Shutdown signal received, draining connections...");

        app.locals.isShuttingDown = true; // /readyz now returns 503

        const forceExit = setTimeout(() => {
            logger.error("Graceful shutdown timed out, forcing exit");
            process.exit(1);
        }, SHUTDOWN_TIMEOUT_MS);
        forceExit.unref(); // this timer alone shouldn't keep the process alive

        server.close(async (err) => {
            if (err) logger.error({ err }, "Error while closing HTTP server");
            try {
                // SHUTDOWN ORDER is the reverse of startup: stop taking work,
                // finish in-flight work (worker.close waits for active jobs),
                // then close the connections that work depended on.
                await closeAIQueue();
                stopBodyLanguageService();
                await disconnectRedis();
                await disconnectDB();
                logger.info("Shutdown complete");
                process.exit(err ? 1 : 0);
            } catch (dbErr) {
                logger.error({ err: dbErr }, "Error while closing MongoDB connection");
                process.exit(1);
            }
        });

        // Close keep-alive sockets that are idle right now (in-flight requests continue).
        server.closeIdleConnections();
    };

    process.on("SIGTERM", () => shutdown("SIGTERM")); // sent by Docker/Kubernetes
    process.on("SIGINT", () => shutdown("SIGINT")); // Ctrl+C in the terminal
};

start().catch((err) => {
    logger.fatal({ err }, "Failed to start server");
    process.exit(1);
});
