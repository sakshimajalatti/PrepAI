const mongoose = require("mongoose");

const mockQuestionSchema = new mongoose.Schema(
    {
        question: { type: String, required: true },
        options: {
            type: [String],
            required: true,
            validate: {
                validator: (value) => Array.isArray(value) && value.length === 4,
                message: "Each mock question must include exactly 4 options.",
            },
        },
        correctOptionIndex: {
            type: Number,
            required: true,
            min: 0,
            max: 3,
        },
        explanation: { type: String, default: "" },
    },
    { _id: false }
);

const mockTestSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        role: { type: String, required: true },
        experience: { type: String, required: true },
        topicsToFocus: { type: String, required: true },
        note: { type: String, default: "" },
        questions: {
            type: [mockQuestionSchema],
            default: [],
        },
        studyMaterial: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// INDEX for the dashboard list query:
//   find({ user }).sort({ createdAt: -1, _id: -1 })  (+ cursor pagination)
// Without it MongoDB scans EVERY document in the collection (COLLSCAN) and
// sorts them in memory. With it, it jumps straight to this user's entries,
// already in the right order (IXSCAN). Field order matters: equality field
// (user) first, then the sort fields. This is the "ESR rule": Equality, Sort, Range.
mockTestSchema.index({ user: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model("MockTest", mockTestSchema);
