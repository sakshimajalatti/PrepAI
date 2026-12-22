/**
 * Request validation with zod.
 *
 * WHY: "never trust the client". Anyone can call the API with curl/Postman and
 * send anything: a missing field, a number where a string is expected, a
 * 50 MB string, or an object like { "$ne": null } (NoSQL injection). Before,
 * each controller hand-checked a few fields with `if (!role || ...)`.
 *
 * Now each route declares a schema (see /validators). This middleware:
 *   1. rejects invalid input with a 400 and a clear message
 *   2. REPLACES req.body/params/query with the parsed result, so controllers
 *      receive clean data (trimmed strings, coerced numbers, defaults applied,
 *      unknown fields stripped).
 *
 * Usage:  router.post("/create", validate({ body: createSchema }), controller)
 */
const AppError = require("../utils/AppError");

const validate = (schemas) => (req, res, next) => {
    for (const key of ["params", "query", "body"]) {
        const schema = schemas[key];
        if (!schema) continue;

        // Express 5 leaves req.body undefined when the request has no body.
        const result = schema.safeParse(req[key] ?? {});

        if (!result.success) {
            const details = result.error.issues.map((issue) => ({
                field: issue.path.join(".") || key,
                message: issue.message,
            }));
            // The first message is shown to the user by the frontend.
            throw new AppError(400, details[0].message, { code: "VALIDATION_ERROR", details });
        }

        if (key === "query") {
            // In Express 5, req.query is a read-only getter, so it can't be
            // assigned. Defining our own property on req shadows it.
            Object.defineProperty(req, "query", {
                value: result.data,
                writable: true,
                configurable: true,
                enumerable: true,
            });
        } else {
            req[key] = result.data;
        }
    }
    next();
};

module.exports = validate;
