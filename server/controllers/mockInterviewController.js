const MockInterview = require("../models/mockInterview");
const AppError = require("../utils/AppError");
const { listUserItems, invalidateUserList } = require("../services/userLists");

// @desc    Create a mock interview session
// @route   POST /api/v1/mock-interviews/create
// @access  Private
const createMockInterview = async (req, res) => {
    const { role, experience, topicsToFocus, note, questions } = req.body; // validated by zod

    // Accept plain strings or { question } objects, drop blanks, keep at most 8.
    const normalizedQuestions = questions
        .map((item) => (typeof item === "string" ? item.trim() : item?.question?.trim()))
        .filter(Boolean)
        .slice(0, 8);

    if (normalizedQuestions.length < 5) {
        throw AppError.badRequest("Question set is invalid for interview mode.");
    }

    const mockInterview = await MockInterview.create({
        user: req.user.id,
        role,
        experience,
        topicsToFocus,
        note,
        questions: normalizedQuestions,
    });
    await invalidateUserList("mock-interviews", req.user.id);

    res.status(201).json({ success: true, mockInterview });
};

// @desc    Get all mock interview sessions for user
// @route   GET /api/v1/mock-interviews/my-interviews?limit=12&cursor=...
// @access  Private
const getMyMockInterviews = async (req, res) => {
    const { items, pageInfo } = await listUserItems(MockInterview, {
        type: "mock-interviews",
        userId: req.user.id,
        ...req.query,
        project: {
            role: 1,
            experience: 1,
            topicsToFocus: 1,
            note: 1,
            source: 1,
            status: 1,
            questionCount: { $size: { $ifNull: ["$questions", []] } },
        },
        res,
    });
    res.status(200).json({ success: true, interviews: items, pageInfo });
};

// @desc    Get mock interview by ID
// @route   GET /api/v1/mock-interviews/:id
// @access  Private (owner only)
const getMockInterviewById = async (req, res) => {
    const mockInterview = await MockInterview.findOne({ _id: req.params.id, user: req.user.id });
    if (!mockInterview) {
        throw AppError.notFound("Mock interview not found");
    }
    res.status(200).json({ success: true, mockInterview });
};

// @desc    Delete mock interview by ID
// @route   DELETE /api/v1/mock-interviews/:id
// @access  Private (owner only)
const deleteMockInterview = async (req, res) => {
    const result = await MockInterview.deleteOne({ _id: req.params.id, user: req.user.id });
    if (result.deletedCount === 0) {
        throw AppError.notFound("Mock interview not found");
    }
    await invalidateUserList("mock-interviews", req.user.id);
    res.status(200).json({ success: true, message: "Mock interview deleted successfully" });
};

module.exports = {
    createMockInterview,
    getMyMockInterviews,
    getMockInterviewById,
    deleteMockInterview,
};
