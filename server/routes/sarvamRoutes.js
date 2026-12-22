const express = require("express");
const { protect } = require("../middlewares/authMiddleware");
const { audioUpload } = require("../middlewares/uploadMiddleware");
const { limit } = require("../middlewares/rateLimiter");
const { textToSpeech, speechToText } = require("../controllers/sarvamController");

const router = express.Router();

router.use(protect, limit("ai")); // speech-to-text is a paid external API too

router.post("/tts", textToSpeech);
router.post("/stt", audioUpload.single("audio"), speechToText); // 10 MB limit, audio only

module.exports = router;
