const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, trim: true, lowercase: true },
        // select: false -> the hash is NEVER returned by queries unless explicitly
        // requested with .select('+password'). Safer than remembering to exclude it everywhere.
        password: { type: String, required: true, select: false },
        profileImageUrl: { type: String, default: null },
        // Incremented on logout to revoke all refresh tokens issued before (see utils/tokens.js).
        tokenVersion: { type: Number, default: 0, select: false },
    },
    {
        timestamps: true,
    }
);

// UNIQUE + case-insensitive (collation strength 2 ignores case).
// 1. The DB itself now guarantees no duplicate accounts, even if two signup
//    requests race each other (the "check then insert" in the controller
//    can't guarantee that on its own).
// 2. Login/register queries use the SAME collation, so they can use this index.
userSchema.index({ email: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

module.exports = mongoose.model("User", userSchema);
