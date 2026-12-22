const Question = require("../models/question");
const Session = require("../models/session");
const AppError = require("../utils/AppError");
const { invalidateUserList } = require("../services/userLists");

/*
 * SECURITY FIX (IDOR): none of these handlers checked ownership before. Any
 * logged-in user could pin, edit notes on, or add questions to ANOTHER user's
 * session just by sending its id.
 *
 * A question has no `user` field: it belongs to a session, which belongs to a
 * user. So ownership is checked through the session.
 */

/** Loads a question only if it belongs to one of the user's sessions. */
const findOwnedQuestion = async (questionId, userId) => {
    const question = await Question.findById(questionId);
    if (!question) throw AppError.notFound("Question not found");

    const ownsSession = await Session.exists({ _id: question.session, user: userId });
    if (!ownsSession) throw AppError.notFound("Question not found"); // don't reveal it exists

    return question;
};

// @desc    Add additional questions to an existing session
// @route   POST /api/v1/questions/add
// @access  Private (owner only)
exports.addQuestionsToSession = async (req, res) => {
    const { sessionId, questions } = req.body; // validated by zod

    const session = await Session.findOne({ _id: sessionId, user: req.user.id });
    if (!session) {
        throw AppError.notFound("Session not found");
    }

    const createdQuestions = await Question.insertMany(
        questions.map((q) => ({ session: sessionId, question: q.question, answer: q.answer }))
    );

    session.questions.push(...createdQuestions.map((q) => q._id));
    await session.save();
    await invalidateUserList("sessions", req.user.id); // question count changed

    res.status(200).json({ message: "Questions added to session", questions: createdQuestions });
};

// @desc    Toggle pin/unpin a question
// @route   POST /api/v1/questions/:id/pin
// @access  Private (owner only)
exports.togglePinQuestion = async (req, res) => {
    const question = await findOwnedQuestion(req.params.id, req.user.id);

    question.isPinned = !question.isPinned;
    await question.save();

    res.status(200).json({
        message: `Question ${question.isPinned ? "pinned" : "unpinned"} successfully`,
        question,
    });
};

// @desc    Update note for a question
// @route   POST /api/v1/questions/:id/note
// @access  Private (owner only)
exports.updateQuestionNote = async (req, res) => {
    const question = await findOwnedQuestion(req.params.id, req.user.id);

    question.note = req.body.note;
    await question.save();

    res.status(200).json({ message: "Question note updated successfully", question });
};
