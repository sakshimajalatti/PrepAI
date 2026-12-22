/**
 * NoSQL-injection protection.
 *
 * THE ATTACK: MongoDB queries are objects, and operators start with "$".
 * If a controller does   User.findOne({ email: req.body.email })
 * and an attacker sends  { "email": { "$ne": null } }
 * the query becomes "find a user whose email is not null", which matches the
 * first user in the database. Similar tricks: $gt, $regex, $where.
 *
 * THE DEFENCE (defence in depth: several independent layers):
 *   1. zod schemas (validate.js) reject objects where a string is expected.
 *   2. This middleware strips every key that starts with "$" or contains "."
 *      from body and query, for routes that have no schema yet.
 *
 * Why not the popular `express-mongo-sanitize` package? It assigns to
 * req.query, which is read-only in Express 5 and throws. Writing it ourselves
 * takes 20 lines and teaches what the package actually does.
 */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const isPlainObject = (value) =>
    value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;

const sanitize = (value) => {
    if (Array.isArray(value)) return value.map(sanitize);
    if (!isPlainObject(value)) return value;

    const clean = {};
    for (const [key, nested] of Object.entries(value)) {
        if (key.startsWith("$") || key.includes(".") || FORBIDDEN_KEYS.has(key)) continue;
        clean[key] = sanitize(nested);
    }
    return clean;
};

const sanitizeRequest = (req, res, next) => {
    // (req.params isn't filled in yet at app level; route params are
    // validated per route as ObjectIds by zod instead.)
    if (req.body) req.body = sanitize(req.body);

    const query = req.query; // read once (it's a getter in Express 5)
    if (query && Object.keys(query).length > 0) {
        Object.defineProperty(req, "query", {
            value: sanitize(query),
            writable: true,
            configurable: true,
            enumerable: true,
        });
    }
    next();
};

module.exports = { sanitizeRequest, sanitize };
