/**
 * Prometheus metrics (Phase 9).
 *
 * Prometheus PULLS ("scrapes") GET /metrics from every API pod every 15s and
 * stores each number as a time series. Grafana then queries Prometheus.
 *
 * METRIC TYPES:
 *   Counter   only goes up (requests served, rejections). Graph it with rate().
 *   Gauge     goes up and down (queue depth, breaker state, memory).
 *   Histogram counts observations into buckets (request durations), so
 *             Prometheus can compute percentiles: histogram_quantile(0.95, ...).
 *
 * THE RED METHOD for every service: Rate, Errors, Duration. All three come
 * from ONE histogram: http_request_duration_seconds (its _count = rate,
 * filter status_code=~"5.." = errors, its buckets = duration percentiles).
 *
 * CARDINALITY (the #1 Prometheus mistake): every distinct label combination is
 * a separate time series held in memory. Labels must have a SMALL, bounded set
 * of values: "route" is the Express pattern (/api/v1/sessions/:id), never the
 * real URL with ids; never put user ids, emails or request ids in labels
 * (those belong in LOGS, i.e. Loki).
 */
const client = require("prom-client");

const register = new client.Registry();
register.setDefaultLabels({ service: "proprep-api" });

// Node.js runtime metrics: CPU, memory/heap, event-loop lag, GC, handles...
client.collectDefaultMetrics({ register });

const httpRequestDuration = new client.Histogram({
    name: "http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route", "status_code"],
    // Buckets chosen for this API: fast CRUD (ms) up to slow AI calls (up to 2 min).
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60, 120],
    registers: [register],
});

const aiJobDuration = new client.Histogram({
    name: "ai_job_duration_seconds",
    help: "End-to-end AI generation time as seen by the API (queue wait + Groq + parsing)",
    labelNames: ["mode", "outcome"], // mode: queue|direct, outcome: success|error
    buckets: [0.5, 1, 2, 5, 10, 20, 30, 60, 120],
    registers: [register],
});

const cacheRequests = new client.Counter({
    name: "cache_requests_total",
    help: "Cache lookups by result",
    labelNames: ["cache", "result"], // cache: ai|list, result: hit|miss|bypass
    registers: [register],
});

const rejections = new client.Counter({
    name: "requests_rejected_total",
    help: "Requests rejected by abuse protection",
    labelNames: ["reason"], // rate_limit_<name> | ai_quota
    registers: [register],
});

// Gauges computed AT SCRAPE TIME (collect). Lazy require() avoids a circular
// import (these modules import metrics.js themselves).
const BREAKER_STATES = { closed: 0, half_open: 1, open: 2 };
new client.Gauge({
    name: "ai_circuit_breaker_state",
    help: "Groq circuit breaker: 0 = closed (normal), 1 = half-open (testing), 2 = open (failing fast)",
    registers: [register],
    collect() {
        const { getBreakerState } = require("./ai/groqClient");
        this.set(BREAKER_STATES[getBreakerState()] ?? 0);
    },
});

new client.Gauge({
    name: "ai_queue_jobs",
    help: "BullMQ AI queue jobs by state",
    labelNames: ["state"],
    registers: [register],
    async collect() {
        const { getQueueCounts } = require("./queue/aiQueue");
        const counts = await getQueueCounts();
        if (!counts) return; // no Redis/queue: report nothing rather than fake zeros
        for (const [state, value] of Object.entries(counts)) this.set({ state }, value);
    },
});

module.exports = { register, httpRequestDuration, aiJobDuration, cacheRequests, rejections };
