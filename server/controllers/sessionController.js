const Session = require("../models/session");
const Question = require("../models/question");
const AppError = require("../utils/AppError");
const { listUserItems, invalidateUserList } = require("../services/userLists");

/*
 * SECURITY FIX (IDOR, "Insecure Direct Object Reference"):
 * getSessionById used to load ANY session by id without checking who owns it.
 * Any logged-in user who knew or guessed another user's session id could read
 * all of their questions and notes.
 *
 * The fix: always query with BOTH the id AND the owner:
 *     Session.findOne({ _id: id, user: req.user.id })
 * If it isn't yours, it behaves exactly as if it doesn't exist (404). Answering
 * 403 would confirm that the id exists, which leaks information.
 */

// @desc    Create a new session & link questions
// @route   POST /api/v1/sessions/create
// @access  Private
const createSession = async (req, res) => {
    const { role, experience, topicsToFocus, description, questions } = req.body;

    const session = await Session.create({
        user: req.user.id,
        role,
        experience,
        topicsToFocus,
        description,
    });

    // insertMany = ONE database round-trip, instead of one create() per question.
    const questionDocs = await Question.insertMany(
        questions.map((q) => ({ session: session._id, question: q.question, answer: q.answer }))
    );

    session.questions = questionDocs.map((q) => q._id);
    await session.save();
    await invalidateUserList("sessions", req.user.id);

    res.status(201).json({ success: true, session });
};

// @desc    Get all sessions for the logged-in user
// @route   GET /api/v1/sessions/my-sessions?limit=12&cursor=...
// @access  Private
//
// BEFORE: .populate("questions") loaded EVERY question with its full answer
// for EVERY session, just so the dashboard card could show "10 Q&A".
// 20 sessions x 30 questions = 600 documents of answer text per page load.
// AFTER: paginated, and only the fields the card shows, plus a computed
// questionCount ($size). The full questions load only when a session is opened.
const getMySessions = async (req, res) => {
    const { items, pageInfo } = await listUserItems(Session, {
        type: "sessions",
        userId: req.user.id,
        ...req.query, // limit, cursor (validated)
        project: {
            role: 1,
            experience: 1,
            topicsToFocus: 1,
            description: 1,
            questionCount: { $size: { $ifNull: ["$questions", []] } },
        },
        res,
    });
    res.status(200).json({ success: true, sessions: items, pageInfo });
};

// @desc    Get session by ID with populated questions
// @route   GET /api/v1/sessions/:id
// @access  Private (owner only)
const getSessionById = async (req, res) => {
    const session = await Session.findOne({ _id: req.params.id, user: req.user.id }).populate({
        path: "questions",
        options: { sort: { isPinned: -1, createdAt: 1 } },
    });

    if (!session) {
        throw AppError.notFound("Session not found");
    }

    res.status(200).json({ success: true, session });
};

// @desc    Delete a session by ID
// @route   DELETE /api/v1/sessions/:id
// @access  Private (owner only)
const deleteSession = async (req, res) => {
    const session = await Session.findOne({ _id: req.params.id, user: req.user.id });

    if (!session) {
        throw AppError.notFound("Session not found");
    }

    await Question.deleteMany({ session: session._id });
    await session.deleteOne();
    await invalidateUserList("sessions", req.user.id);

    res.status(200).json({ success: true, message: "Session and associated questions deleted" });
};

module.exports = {
    createSession,
    getMySessions,
    getSessionById,
    deleteSession,
};
