const mongoose = require("mongoose");

const mockInterviewSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        role: { type: String, required: true },
        experience: { type: String, required: true },
        topicsToFocus: { type: String, required: true },
        note: { type: String, default: "" },
        source: {
            type: String,
            enum: ["standard", "resume"],
            default: "standard",
        },
        resumeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Resume",
            default: null,
        },
        questions: {
            type: [String],
            default: [],
        },
        status: {
            type: String,
            enum: ["in-progress", "completed"],
            default: "in-progress",
        },
        feedback: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
        bodyLanguageSummary: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
        completedAt: { type: Date, default: null },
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
mockInterviewSchema.index({ user: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model("MockInterview", mockInterviewSchema);
