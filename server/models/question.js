const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
    {
        session: { type: mongoose.Schema.Types.ObjectId, ref: "Session" },
        question: String,
        answer: String,
        note: String,
        isPinned: { type: Boolean, default: false },
    },
    {
        timestamps: true,
    }
);

// Supports: questions of one session, pinned first, then oldest first
// (getSessionById's populate sort) and Question.deleteMany({ session }).
questionSchema.index({ session: 1, isPinned: -1, createdAt: 1 });

module.exports = mongoose.model("Question", questionSchema);
