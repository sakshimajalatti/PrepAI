/**
 * npm run db:sync-indexes
 *
 * Makes the indexes in MongoDB match the ones declared in the Mongoose schemas:
 * creates missing ones and drops ones no longer declared. Run it on deploy (a CI
 * step or a Kubernetes Job), NOT on every app start.
 *
 * If the unique email index fails, there are duplicate accounts (e.g.
 * "a@x.com" and "A@x.com"). The script lists them so you can merge or delete them first.
 */
const mongoose = require("mongoose");
const env = require("../config/env");

const models = [
    require("../models/user"),
    require("../models/session"),
    require("../models/question"),
    require("../models/mockTest"),
    require("../models/mockInterview"),
];

(async () => {
    await mongoose.connect(env.MONGO_URI, { autoIndex: false });
    let failed = false;

    for (const Model of models) {
        try {
            const dropped = await Model.syncIndexes();
            const indexes = (await Model.listIndexes()).map((i) => i.name);
            console.log(
                `✔ ${Model.modelName}: ${indexes.join(", ")}${dropped.length ? ` (dropped: ${dropped.join(", ")})` : ""}`
            );
        } catch (err) {
            failed = true;
            console.error(`✖ ${Model.modelName}: ${err.message}`);
            if (Model.modelName === "User" && err.code === 11000) {
                const dupes = await Model.aggregate([
                    { $group: { _id: { $toLower: "$email" }, count: { $sum: 1 }, ids: { $push: "$_id" } } },
                    { $match: { count: { $gt: 1 } } },
                ]);
                console.error("  Duplicate emails (case-insensitive):", JSON.stringify(dupes, null, 2));
            }
        }
    }

    await mongoose.disconnect();
    process.exit(failed ? 1 : 0);
})();
