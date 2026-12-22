/**
 * Jest configuration (Phase 4).
 *
 *   npm test                 all tests
 *   npm run test:unit        fast, pure-logic tests (no database)
 *   npm run test:integration HTTP tests against a real (in-memory) MongoDB
 *   npm run test:coverage    + coverage report in coverage/
 */
module.exports = {
    testEnvironment: "node",
    roots: ["<rootDir>/tests"],

    // Runs ONCE before all test files: starts an in-memory MongoDB.
    globalSetup: "<rootDir>/tests/setup/globalSetup.js",
    globalTeardown: "<rootDir>/tests/setup/globalTeardown.js",
    // Runs in EVERY test file before any module loads: sets test env vars.
    setupFiles: ["<rootDir>/tests/setup/env.js"],

    // Fail on forgotten timers/sockets instead of hanging forever.
    testTimeout: 20_000,
    // Reset jest.fn() call counts between tests so they can't leak into each other.
    clearMocks: true,

    collectCoverageFrom: [
        "**/*.js",
        "!**/node_modules/**",
        "!tests/**",
        "!coverage/**",
        "!scripts/**",
        "!server.js", // process wiring (listen, signals): covered by the Docker smoke test
        "!worker.js",
        "!*.config.js",
    ],
    // Coverage RATCHET: CI fails if coverage drops below these numbers.
    // Raise them as you add tests; never lower them to make a build pass.
    coverageThreshold: {
        global: { statements: 78, branches: 60, functions: 72, lines: 78 },
    },
};
