/**
 * Starts ONE in-memory MongoDB for the whole test run.
 *
 * mongodb-memory-server downloads a real `mongod` binary (cached after the
 * first run) and runs it with in-memory storage. So tests hit a REAL MongoDB
 * (real indexes, real aggregation, real unique constraints) instead of a mock
 * that might behave differently. Each test file then uses its own database
 * inside it (tests/helpers/db.js), so files can run in parallel safely.
 *
 * In CI you can skip the download and point at a service container instead:
 *   MONGO_URI_TEST=mongodb://localhost:27017 npm test
 */
const { MongoMemoryServer } = require("mongodb-memory-server");

module.exports = async () => {
    if (process.env.MONGO_URI_TEST) return;

    const mongod = await MongoMemoryServer.create();
    globalThis.__MONGOD__ = mongod; // read back in globalTeardown
    // Worker processes are started after this and inherit process.env.
    process.env.MONGO_URI_TEST = mongod.getUri();
};
