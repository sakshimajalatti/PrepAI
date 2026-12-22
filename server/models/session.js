const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        role: { type: String, required: true },
        experience: { type: String, required: true },
        topicsToFocus: { type: String, required: true },
        description: String,
        questions: [{ type: mongoose.Schema.Types.ObjectId, ref: "Question" }],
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
sessionSchema.index({ user: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model("Session", sessionSchema);
