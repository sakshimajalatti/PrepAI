const express = require("express");
const {
    togglePinQuestion,
    updateQuestionNote,
    addQuestionsToSession,
} = require("../controllers/questionController");
const { protect } = require("../middlewares/authMiddleware");
const validate = require("../middlewares/validate");
const { idParams } = require("../validators/common");
const { addQuestionsSchema, updateNoteSchema } = require("../validators/sessionValidators");

const router = express.Router();

router.use(protect);

router.post("/:id/pin", validate({ params: idParams }), togglePinQuestion);
router.post("/:id/note", validate({ params: idParams, body: updateNoteSchema }), updateQuestionNote);
router.post("/add", validate({ body: addQuestionsSchema }), addQuestionsToSession);

module.exports = router;
