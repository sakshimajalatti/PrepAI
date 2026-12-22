/**
 * AI generation job queue (BullMQ on Redis).
 *
 * WHAT IS A JOB QUEUE: instead of doing slow work inside the HTTP request, the
 * API puts a "job" (here: { prompt, expectedType }) into a list in Redis.
 * Separate WORKERS take jobs off the list and process them.
 *
 *     API instance(s) --add job--> [ Redis: ai-generation queue ] --> worker(s) --> Groq
 *
 * WHY USE IT HERE:
 *  1. GLOBAL CONCURRENCY CONTROL: Groq's free tier allows about 30 requests a
 *     minute. With 3 API instances, each limiting itself to 4 concurrent
 *     calls, you'd still send 12 at once. The queue's limiter lives in Redis,
 *     so it applies across ALL instances and workers together.
 *  2. LOAD LEVELLING: a burst of 200 requests doesn't become 200 simultaneous
 *     Groq calls (most rejected with 429). They wait their turn.
 *  3. DECOUPLING + SCALING: workers can run as separate processes (worker.js)
 *     and scale independently from the API, e.g. 2 API pods and 5 worker pods.
 *  4. VISIBILITY: failed jobs and their reasons stay in Redis for 24h.
 *
 * PATTERN USED: "request-reply over a queue". The HTTP request adds a job and
 * WAITS for its result (job.waitUntilFinished). The API contract doesn't
 * change, so the frontend needed no changes. The fully async version
 * (respond 202 + jobId immediately, push the result via SSE/WebSocket) is the
 * natural next step for very long jobs.
 *
 * GRACEFUL DEGRADATION: without Redis, runAIJob() calls Groq directly.
 */
const { Queue, QueueEvents, Worker } = require("bullmq");
const env = require("../../config/env");
const logger = require("../../config/logger");
const { createBullConnection, isRedisReady } = require("../../config/redis");
const { generateFromGroq, createHttpError } = require("../ai/groqClient");
const { aiJobDuration } = require("../metrics");

const QUEUE_NAME = "ai-generation";
const JOB_WAIT_TIMEOUT_MS = 110_000; // > worst case of Groq timeout x retries
const READY_TIMEOUT_MS = 5_000;

let queue = null;
let queueEvents = null;
let worker = null;

const withTimeout = (promise, ms, label) =>
    Promise.race([
        promise,
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`${label} not ready after ${ms}ms`)), ms)
        ),
    ]);

const initAIQueue = async () => {
    if (!env.REDIS_URL) return false;

    try {
        queue = new Queue(QUEUE_NAME, {
            connection: createBullConnection(),
            defaultJobOptions: {
                attempts: 1, // retries already happen inside groqClient: retry at ONE layer only
                removeOnComplete: { age: 3600, count: 1000 }, // don't let Redis fill up with old jobs
                removeOnFail: { age: 24 * 3600 }, // keep failures for a day to debug
            },
        });
        queueEvents = new QueueEvents(QUEUE_NAME, { connection: createBullConnection() });
        await withTimeout(
            Promise.all([queue.waitUntilReady(), queueEvents.waitUntilReady()]),
            READY_TIMEOUT_MS,
            "Queue"
        );
        logger.info("AI job queue ready");
        return true;
    } catch (err) {
        logger.error({ err: err.message }, "AI queue unavailable: AI calls will run directly");
        await closeAIQueue();
        return false;
    }
};

/** Errors cross the Redis boundary as strings, so status + message are encoded as JSON. */
const encodeJobError = (err) => JSON.stringify({ status: err.status || 500, message: err.message });

const decodeJobError = (err) => {
    if (/timed out/i.test(err.message)) {
        return createHttpError(504, "AI generation is taking too long. Please try again.");
    }
    try {
        const { status, message } = JSON.parse(err.message);
        return createHttpError(status, message);
    } catch {
        return createHttpError(500, "AI generation failed.");
    }
};

/** Used by aiController in place of calling Groq directly. */
const runAIJob = async (prompt, expectedType) => {
    // No queue, or Redis is down right now: degrade to a direct call.
    const mode = !queue || !isRedisReady() ? "direct" : "queue";
    const end = aiJobDuration.startTimer({ mode });
    try {
        const result =
            mode === "direct"
                ? await generateFromGroq(prompt, expectedType)
                : await runQueued(prompt, expectedType);
        end({ outcome: "success" });
        return result;
    } catch (err) {
        end({ outcome: "error" });
        throw err;
    }
};

const runQueued = async (prompt, expectedType) => {
    const job = await queue.add("generate", { prompt, expectedType });
    try {
        return await job.waitUntilFinished(queueEvents, JOB_WAIT_TIMEOUT_MS);
    } catch (err) {
        throw decodeJobError(err);
    }
};

/** Start a worker that processes AI jobs (in the API process or in worker.js). */
const startAIWorker = () => {
    if (!env.REDIS_URL) return null;

    worker = new Worker(
        QUEUE_NAME,
        async (job) => {
            try {
                return await generateFromGroq(job.data.prompt, job.data.expectedType);
            } catch (err) {
                throw new Error(encodeJobError(err), { cause: err });
            }
        },
        {
            connection: createBullConnection(),
            concurrency: env.AI_CONCURRENCY, // jobs processed in parallel by THIS worker
            limiter: { max: 30, duration: 60_000 }, // GLOBAL: at most 30 jobs/min across all workers
        }
    );

    worker.on("failed", (job, err) => logger.warn({ jobId: job?.id, err: err.message }, "AI job failed"));
    worker.on("error", (err) => logger.error({ err: err.message }, "AI worker error"));
    logger.info({ concurrency: env.AI_CONCURRENCY }, "AI worker started");
    return worker;
};

const getQueueCounts = async () => {
    if (!queue || !isRedisReady()) return null;
    try {
        return await queue.getJobCounts("waiting", "active", "failed", "delayed");
    } catch {
        return null;
    }
};

/** worker.close() waits for ACTIVE jobs to finish: graceful shutdown for workers. */
const closeAIQueue = async () => {
    await Promise.allSettled([worker?.close(), queueEvents?.close(), queue?.close()]);
    worker = queueEvents = queue = null;
};

module.exports = { initAIQueue, runAIJob, startAIWorker, getQueueCounts, closeAIQueue };
