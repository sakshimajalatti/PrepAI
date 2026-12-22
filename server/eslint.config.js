// ESLint "flat config" (the format used since ESLint 9).
// ESLint finds BUGS (unused variables, undefined names, unreachable code);
// Prettier (separate tool) only handles FORMATTING. Keep the two jobs apart.
const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
    { ignores: ["node_modules/", "uploads/", "coverage/"] },
    js.configs.recommended,
    {
        files: ["**/*.js"],
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: "commonjs",
            globals: { ...globals.node },
        },
        rules: {
            // `_`-prefixed args are intentionally unused (e.g. Express's `next`).
            "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrors: "none" }],
            // Use the pino logger instead of console (config/env.js is the exception).
            "no-console": "warn",
            eqeqeq: ["error", "always"],
            "prefer-const": "error",
        },
    },
    {
        files: ["config/env.js", "scripts/**/*.js"],
        rules: { "no-console": "off" },
    },
    {
        // Test files: describe/it/expect/jest are globals provided by Jest.
        files: ["tests/**/*.js"],
        languageOptions: { globals: { ...globals.jest } },
    },
];
