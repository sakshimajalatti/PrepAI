/**
 * Records every HTTP request in http_request_duration_seconds.
 *
 * The ROUTE label is the matched Express pattern ("/api/v1/sessions/:id"), not
 * the real URL with ids in it. Every distinct label value is a separate time
 * series, so it must come from a small, fixed set.
 *
 * HOW THE ROUTE IS FOUND (two gotchas, both caught by tests/integration/metrics.test.js):
 *  1. When the response finishes, Express has already left the nested routers
 *     and reset req.baseUrl to "", so the label came out as just "/:id".
 *     -> capture the full pattern at the moment Express MATCHES the route (it
 *        assigns req.route then, while req.baseUrl is still the mount path).
 *  2. Requests rejected by ROUTER-LEVEL middleware (router.use(protect) -> 401,
 *     or 404 inside /api/v1) never match a route at all.
 *     -> fall back to the deepest router mount they reached: "/api/v1/sessions/*".
 *        Mount paths are fixed strings in our code, so this stays bounded.
 *  Anything else (no router reached, e.g. a scanner probing /wp-admin) is
 *  "unmatched": otherwise 10,000 random URLs would create 10,000 series.
 */
const { httpRequestDuration } = require("../services/metrics");

const SKIP = new Set(["/metrics", "/healthz", "/readyz"]); // probes/scrapes would drown real traffic

/** Turn a property into a getter/setter pair that also calls onSet. */
const watch = (obj, prop, onSet) => {
    let value = obj[prop];
    Object.defineProperty(obj, prop, {
        configurable: true,
        enumerable: true,
        get: () => value,
        set(next) {
            value = next;
            onSet(next);
        },
    });
};

const metricsMiddleware = (req, res, next) => {
    if (SKIP.has(req.path)) return next();

    let matched = null;
    let deepestMount = "";
    watch(req, "route", (route) => {
        if (route?.path) matched = `${req.baseUrl}${route.path}`;
    });
    watch(req, "baseUrl", (base) => {
        if (base && base.length > deepestMount.length) deepestMount = base;
    });

    const end = httpRequestDuration.startTimer();
    res.on("finish", () => {
        const route = matched ?? (deepestMount ? `${deepestMount}/*` : "unmatched");
        end({ method: req.method, route, status_code: res.statusCode });
    });
    next();
};

module.exports = metricsMiddleware;
