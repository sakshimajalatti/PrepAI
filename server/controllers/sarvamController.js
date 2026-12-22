const axios = require("axios");
const { withRetry } = require("../utils/retry");

const getSarvamHeaders = () => {
    const apiKey = process.env.SARVAM_API_KEY?.trim();

    if (!apiKey) {
        const error = new Error("SARVAM_API_KEY is not set.");
        error.status = 500;
        throw error;
    }

    return {
        "api-subscription-key": apiKey,
    };
};

const resolveTranscript = (payload) => {
    if (!payload || typeof payload !== "object") return "";

    if (typeof payload.transcript === "string") return payload.transcript;
    if (typeof payload.text === "string") return payload.text;
    if (typeof payload.output === "string") return payload.output;

    if (Array.isArray(payload.results) && payload.results.length > 0) {
        const parts = payload.results.map((item) => item?.transcript || item?.text || "").filter(Boolean);
        if (parts.length > 0) return parts.join(" ").trim();
    }

    if (Array.isArray(payload.segments) && payload.segments.length > 0) {
        const parts = payload.segments.map((item) => item?.text || item?.transcript || "").filter(Boolean);
        if (parts.length > 0) return parts.join(" ").trim();
    }

    return "";
};

// @desc    Text to speech is disabled (browser voice is used instead)
// @route   POST /api/sarvam/tts
// @access  Private
const textToSpeech = async (req, res) => {
    res.status(410).json({
        success: false,
        message: "Server TTS is disabled. Use browser voice on client side.",
    });
};

// @desc    Convert speech to text using Sarvam STT
// @route   POST /api/sarvam/stt
// @access  Private
const speechToText = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: "Audio file is required." });
        }

        const baseUrl = process.env.SARVAM_API_BASE_URL || "https://api.sarvam.ai";
        const endpoint = process.env.SARVAM_STT_URL || `${baseUrl}/speech-to-text`;

        // A FormData stream can only be sent once, so it's rebuilt on every attempt.
        const buildForm = () => {
            const formData = new FormData();
            formData.append(
                "file",
                new Blob([req.file.buffer], { type: req.file.mimetype || "audio/webm" }),
                req.file.originalname || "answer.webm"
            );
            formData.append("language_code", process.env.SARVAM_STT_LANG || "en-IN");
            return formData;
        };

        // One retry on transient failures (network, 429, 5xx): see utils/retry.js
        const response = await withRetry(
            () => axios.post(endpoint, buildForm(), { headers: { ...getSarvamHeaders() }, timeout: 60000 }),
            {
                retries: 1,
                onRetry: ({ delay }) => req.log.warn({ delay }, "Sarvam STT failed, retrying"),
            }
        );

        const data = response?.data || {};
        const transcript = resolveTranscript(data);

        if (!transcript) {
            return res.status(502).json({ message: "Transcription failed. Could not extract transcript." });
        }

        res.status(200).json({ success: true, transcript, raw: data });
    } catch (error) {
        req.log.error({ err: error, upstream: error?.response?.data }, "Sarvam STT error");
        res.status(error.status || 500).json({
            message: error?.response?.data?.message || error.message || "Failed to transcribe speech.",
        });
    }
};

module.exports = {
    textToSpeech,
    speechToText,
};
