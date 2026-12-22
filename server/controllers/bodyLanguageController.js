/**
 * Proxy controller forwarding requests from the authenticated PrepAI API
 * to the modular Python MediaPipe Body Language Analysis Service (Phase 1).
 *
 * Gracefully reports 503 when the Python service is offline so the core
 * voice-based Mock Interview (Groq + Sarvam STT) is never disrupted.
 */
const axios = require("axios");
const env = require("../config/env");

const baseUrl = () => env.BODY_LANGUAGE_SERVICE_URL.replace(/\/$/, "");

const createClient = () =>
    axios.create({
        baseURL: baseUrl(),
        timeout: env.BODY_LANGUAGE_TIMEOUT_MS,
    });

const handleUpstreamError = (req, res, error, fallbackMessage) => {
    const status = error?.response?.status;
    if (status) {
        return res.status(status).json({
            success: false,
            message: error.response?.data?.detail || error.response?.data?.message || fallbackMessage,
        });
    }

    const isUnavailable =
        error?.code === "ECONNREFUSED" ||
        error?.code === "ENOTFOUND" ||
        error?.code === "ETIMEDOUT" ||
        error?.code === "ECONNABORTED";

    if (isUnavailable) {
        req.log.warn({ err: error }, "Body language service unavailable");
        return res.status(503).json({
            success: false,
            available: false,
            message:
                "Body language analysis service is currently offline. Voice interview remains available.",
        });
    }

    req.log.error({ err: error }, fallbackMessage);
    return res.status(502).json({
        success: false,
        message: fallbackMessage,
    });
};

// @desc    Check if the MediaPipe body language service is reachable
// @route   GET /api/v1/body-language/health
// @access  Private
const getHealth = async (req, res) => {
    try {
        const response = await createClient().get("/health", { timeout: 2500 });
        return res.status(200).json({
            success: true,
            available: true,
            ...response.data,
        });
    } catch {
        return res.status(200).json({
            success: true,
            available: false,
            status: "offline",
            message: "Body language service is not running.",
        });
    }
};

// @desc    Create a reusable body-language analysis session
// @route   POST /api/v1/body-language/sessions
// @access  Private
const createSession = async (req, res) => {
    try {
        const workflowContext =
            typeof req.body?.workflow_context === "string" && req.body.workflow_context.trim()
                ? req.body.workflow_context.trim()
                : "mock_interview";

        const response = await createClient().post("/sessions", {
            workflow_context: workflowContext,
        });
        return res.status(201).json({
            success: true,
            ...response.data,
        });
    } catch (error) {
        return handleUpstreamError(req, res, error, "Failed to start body language session.");
    }
};

// @desc    Request posture recalibration on an active session
// @route   POST /api/v1/body-language/sessions/:sessionId/calibrate
// @access  Private
const calibrateSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const response = await createClient().post(`/sessions/${encodeURIComponent(sessionId)}/calibrate`);
        return res.status(200).json({
            success: true,
            ...response.data,
        });
    } catch (error) {
        return handleUpstreamError(req, res, error, "Failed to recalibrate posture baseline.");
    }
};

// @desc    Analyze a single base64 webcam frame
// @route   POST /api/v1/body-language/sessions/:sessionId/analyze-frame
// @access  Private
const analyzeFrame = async (req, res) => {
    const { image_base64: imageBase64, timestamp_sec: timestampSec } = req.body || {};
    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
        return res.status(400).json({ success: false, message: "image_base64 is required." });
    }

    try {
        const { sessionId } = req.params;
        const response = await createClient().post(
            `/sessions/${encodeURIComponent(sessionId)}/analyze-frame`,
            {
                image_base64: imageBase64,
                ...(typeof timestampSec === "number" ? { timestamp_sec: timestampSec } : {}),
            }
        );
        return res.status(200).json({
            success: true,
            analysis: response.data,
        });
    } catch (error) {
        return handleUpstreamError(req, res, error, "Failed to analyze webcam frame.");
    }
};

// @desc    Get aggregated summary for an active session
// @route   GET /api/v1/body-language/sessions/:sessionId/summary
// @access  Private
const getSessionSummary = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const response = await createClient().get(`/sessions/${encodeURIComponent(sessionId)}/summary`);
        return res.status(200).json({
            success: true,
            summary: response.data,
        });
    } catch (error) {
        return handleUpstreamError(req, res, error, "Failed to fetch body language summary.");
    }
};

// @desc    Close session and return final aggregated summary
// @route   DELETE /api/v1/body-language/sessions/:sessionId
// @access  Private
const closeSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const response = await createClient().delete(`/sessions/${encodeURIComponent(sessionId)}`);
        return res.status(200).json({
            success: true,
            ...response.data,
        });
    } catch (error) {
        return handleUpstreamError(req, res, error, "Failed to close body language session.");
    }
};

module.exports = {
    getHealth,
    createSession,
    calibrateSession,
    analyzeFrame,
    getSessionSummary,
    closeSession,
};
