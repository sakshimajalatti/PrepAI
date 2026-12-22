const mongoose = require("mongoose");
const env = require("./env");
const logger = require("./logger");

// Only fields defined in the schema can be used in query filters.
mongoose.set("strictQuery", true);

/**
 * Connect to MongoDB. Throws on failure so server.js can decide what to do
 * (previously this called process.exit() itself, which hid the decision deep
 * inside a helper and made it impossible to test).
 */
const connectDB = async () => {
    const { connection } = mongoose;

    // Connection lifecycle events: useful to see in logs when the DB blips.
    connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
    connection.on("reconnected", () => logger.info("MongoDB reconnected"));
    connection.on("error", (err) => logger.error({ err }, "MongoDB connection error"));

    await mongoose.connect(env.MONGO_URI, {
        serverSelectionTimeoutMS: 10_000, // fail after 10s instead of hanging for 30s
        maxPoolSize: 10, // max parallel connections from this process
        // In development Mongoose builds missing indexes on startup (convenient).
        // In production that's risky: building an index on a big collection is
        // heavy and would run on EVERY deploy/restart. There, indexes are
        // managed on purpose with `npm run db:sync-indexes`.
        autoIndex: !env.isProduction,
    });

    logger.info("MongoDB connected");
};

const disconnectDB = () => mongoose.connection.close();

// readyState: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
const isDBConnected = () => mongoose.connection.readyState === 1;

module.exports = { connectDB, disconnectDB, isDBConnected };
