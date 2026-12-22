const MockTest = require("../models/mockTest");
const AppError = require("../utils/AppError");
const { listUserItems, invalidateUserList } = require("../services/userLists");

// Ownership is part of the query ({ _id, user }): one DB call, and someone
// else's test looks exactly like a missing one (404).

// @desc    Create a mock test
// @route   POST /api/v1/mock-tests/create
// @access  Private
const createMockTest = async (req, res) => {
    const { role, experience, topicsToFocus, note, questions } = req.body; // validated by zod

    const mockTest = await MockTest.create({
        user: req.user.id,
        role,
        experience,
        topicsToFocus,
        note,
        questions,
    });
    await invalidateUserList("mock-tests", req.user.id);

    res.status(201).json({ success: true, mockTest });
};

// @desc    Get all mock tests for the logged-in user
// @route   GET /api/v1/mock-tests/my-tests?limit=12&cursor=...
// @access  Private
// The list excludes the heavy fields (every MCQ with options + explanation,
// and the AI study material); the card only needs the count.
const getMyMockTests = async (req, res) => {
    const { items, pageInfo } = await listUserItems(MockTest, {
        type: "mock-tests",
        userId: req.user.id,
        ...req.query,
        project: {
            role: 1,
            experience: 1,
            topicsToFocus: 1,
            note: 1,
            questionCount: { $size: { $ifNull: ["$questions", []] } },
        },
        res,
    });
    res.status(200).json({ success: true, tests: items, pageInfo });
};

// @desc    Get mock test by ID
// @route   GET /api/v1/mock-tests/:id
// @access  Private (owner only)
const getMockTestById = async (req, res) => {
    const mockTest = await MockTest.findOne({ _id: req.params.id, user: req.user.id });
    if (!mockTest) {
        throw AppError.notFound("Mock test not found");
    }
    res.status(200).json({ success: true, mockTest });
};

// @desc    Delete a mock test by ID
// @route   DELETE /api/v1/mock-tests/:id
// @access  Private (owner only)
const deleteMockTest = async (req, res) => {
    const result = await MockTest.deleteOne({ _id: req.params.id, user: req.user.id });
    if (result.deletedCount === 0) {
        throw AppError.notFound("Mock test not found");
    }
    await invalidateUserList("mock-tests", req.user.id);
    res.status(200).json({ success: true, message: "Mock test deleted successfully" });
};

module.exports = {
    createMockTest,
    getMyMockTests,
    getMockTestById,
    deleteMockTest,
};
