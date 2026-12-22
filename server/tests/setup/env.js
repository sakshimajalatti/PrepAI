/**
 * Environment for every test file. Runs BEFORE any app module is required,
 * so config/env.js validates THIS configuration, never your personal .env.
 */
const os = require("os");
const path = require("path");

process.env.NODE_ENV = "test";
process.env.MONGO_URI = process.env.MONGO_URI_TEST;
process.env.JWT_SECRET = "test-access-secret-that-is-long-enough-123";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-that-is-long-enough-456";
process.env.GROQ_API_KEY = "test-groq-key";
process.env.CORS_ORIGINS = "http://localhost:5173";
process.env.STORAGE_DRIVER = "local";
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `proprep-test-uploads-${process.pid}`);

// Redis is OFF by default: the app's degraded mode. tests/integration/redis.test.js
// turns it on when TEST_REDIS_URL is set (locally: your docker-compose Redis; in CI: a service container).
delete process.env.REDIS_URL;
// Never call the real Groq/Sarvam even if your shell exports these.
delete process.env.GROQ_API_BASE_URL;
delete process.env.GROK_API_BASE_URL;
