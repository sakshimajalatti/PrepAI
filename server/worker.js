/**
 * Standalone AI worker process:  npm run worker
 *
 * Runs ONLY the BullMQ worker, with no HTTP server. With
 * RUN_WORKER_IN_PROCESS=false on the API, you can run API and workers as
 * separate processes (or containers) and scale them independently. AI jobs are
 * slow and CPU-light; HTTP traffic is fast. Different workloads, different scaling.
 */
const env = require("./config/env");
const logger = require("./config/logger");
const { connectRedis, disconnectRedis } = require("./config/redis");
const { startAIWorker, closeAIQueue } = require("./services/queue/aiQueue");

const start = async () => {
    if (!env.REDIS_URL) {
        logger.fatal("REDIS_URL is required to run the worker");
        process.exit(1);
    }
    await connectRedis();
    startAIWorker();

    const shutdown = async (signal) => {
        logger.info({ signal }, "Worker shutting down (finishing active jobs)...");
        const force = setTimeout(() => process.exit(1), 60_000);
        force.unref();
        await closeAIQueue(); // waits for in-progress jobs
        await disconnectRedis();
        process.exit(0);
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
};

start().catch((err) => {
    logger.fatal({ err }, "Worker failed to start");
    process.exit(1);
});
