/**
 * Health endpoints, used by Docker HEALTHCHECK, Kubernetes probes and load balancers.
 *
 *  /healthz (LIVENESS):  "Is the process alive?" Only answers 200, with no
 *      dependency checks. If this fails, Kubernetes RESTARTS the container.
 *      Don't check the DB here: if Mongo goes down, restarting every API pod
 *      won't fix it and only makes things worse.
 *
 *  /readyz (READINESS):  "Can I serve traffic right now?" Checks the DB
 *      connection. If this fails, Kubernetes stops SENDING traffic to the pod
 *      (it does not restart it). It also returns 503 during graceful shutdown,
 *      so the load balancer drains the pod before it exits.
 *
 *  REQUIRED vs OPTIONAL dependencies: MongoDB is required (nothing works
 *  without it), so a DB outage makes the pod NOT READY. Redis is optional (the
 *  app degrades gracefully), so a Redis outage is reported as "degraded" but
 *  the pod stays READY. Marking pods unready because of an optional
 *  dependency would turn a partial outage into a total one.
 */
const express = require("express");
const env = require("../config/env");
const { isDBConnected } = require("../config/db");
const { isRedisReady } = require("../config/redis");
const { getBreakerState } = require("../services/ai/groqClient");
const { getQueueCounts } = require("../services/queue/aiQueue");

const router = express.Router();

router.get("/healthz", (req, res) => {
    res.status(200).json({ status: "ok" });
});

router.get("/readyz", async (req, res) => {
    const db = isDBConnected();
    const redis = env.REDIS_URL ? (isRedisReady() ? "up" : "down") : "disabled";
    const ready = db && !req.app.locals.isShuttingDown;
    const degraded = redis === "down" || getBreakerState() !== "closed";

    res.status(ready ? 200 : 503).json({
        status: !ready ? "not_ready" : degraded ? "degraded" : "ready",
        checks: {
            database: db ? "up" : "down",
            redis,
            aiCircuitBreaker: getBreakerState(),
            aiQueue: await getQueueCounts(), // waiting / active / failed jobs
        },
        uptime: Math.round(process.uptime()),
    });
});

module.exports = router;
