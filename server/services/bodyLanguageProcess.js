/**
 * Optional dev-only launcher for the local Python MediaPipe body-language service.
 *
 * When BODY_LANGUAGE_AUTO_START is enabled (default: true in development, false in
 * production/test), starting `npm run dev` in server/ checks if the service is
 * already responding on BODY_LANGUAGE_SERVICE_URL/health; if not, it spawns
 * `python -m uvicorn server:app` and shuts it down cleanly on server exit.
 */
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const axios = require("axios");
const env = require("../config/env");
const logger = require("../config/logger");

let childProcess = null;

const SERVICE_DIR = path.resolve(__dirname, "..", "..", "body-language-service");

const isServiceHealthy = async () => {
    try {
        await axios.get(`${env.BODY_LANGUAGE_SERVICE_URL.replace(/\/$/, "")}/health`, { timeout: 1500 });
        return true;
    } catch {
        return false;
    }
};

const parseHostPort = () => {
    try {
        const parsed = new URL(env.BODY_LANGUAGE_SERVICE_URL);
        return {
            host: parsed.hostname || "127.0.0.1",
            port: parsed.port || (parsed.protocol === "https:" ? "443" : "80"),
        };
    } catch {
        return { host: "127.0.0.1", port: "8100" };
    }
};

const startBodyLanguageService = async () => {
    if (!env.BODY_LANGUAGE_AUTO_START) return;

    if (!fs.existsSync(path.join(SERVICE_DIR, "server.py"))) {
        logger.debug({ dir: SERVICE_DIR }, "Body language service directory not found; skipping auto-start");
        return;
    }

    if (await isServiceHealthy()) {
        logger.info({ url: env.BODY_LANGUAGE_SERVICE_URL }, "Body language service already running");
        return;
    }

    const { host, port } = parseHostPort();
    const pythonCmd = process.env.PYTHON_CMD || "python";

    try {
        const proc = spawn(
            pythonCmd,
            ["-m", "uvicorn", "server:app", "--host", host, "--port", String(port)],
            {
                cwd: SERVICE_DIR,
                stdio: ["ignore", "pipe", "pipe"],
                windowsHide: true,
            }
        );

        childProcess = proc;

        proc.stdout?.on("data", (chunk) => {
            const line = chunk.toString().trim();
            if (line) logger.debug({ service: "body-language" }, line);
        });

        proc.stderr?.on("data", (chunk) => {
            const line = chunk.toString().trim();
            if (!line) return;
            // uvicorn logs normal startup messages to stderr
            if (/Application startup complete|Uvicorn running/i.test(line)) {
                logger.info({ service: "body-language" }, line);
            } else {
                logger.debug({ service: "body-language" }, line);
            }
        });

        proc.on("error", (err) => {
            logger.warn(
                { err, pythonCmd },
                "Could not auto-start MediaPipe body language service; voice interviews remain available"
            );
            if (childProcess === proc) childProcess = null;
        });

        proc.on("exit", (code, signal) => {
            if (code !== 0 && code !== null) {
                logger.warn({ code, signal }, "Body language service exited unexpectedly");
            }
            if (childProcess === proc) childProcess = null;
        });

        logger.info(
            { url: env.BODY_LANGUAGE_SERVICE_URL, pid: proc.pid },
            "Auto-starting MediaPipe body language service..."
        );
    } catch (err) {
        logger.warn(
            { err },
            "Failed to spawn MediaPipe body language service; voice interviews remain available"
        );
    }
};

const stopBodyLanguageService = () => {
    if (!childProcess) return;
    const proc = childProcess;
    childProcess = null;
    try {
        proc.kill("SIGTERM");
        logger.info({ pid: proc.pid }, "Stopped MediaPipe body language service");
    } catch {
        // process may already have exited
    }
};

module.exports = {
    startBodyLanguageService,
    stopBodyLanguageService,
};
