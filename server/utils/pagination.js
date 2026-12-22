/**
 * Cursor-based ("keyset") pagination for "my items, newest first" lists.
 *
 * WHY NOT skip/limit (page=5 -> skip(80).limit(20))?
 *   - skip(N) still walks over N index entries, so page 500 is slow.
 *   - If a new item is created while the user scrolls, everything shifts by
 *     one and the user sees duplicates or misses items.
 *
 * CURSOR: "give me 12 items OLDER than the last one I saw". The cursor encodes
 * the last item's (createdAt, _id). _id breaks ties when two items share the
 * same createdAt. The query is
 *     createdAt < c.createdAt  OR  (createdAt == c.createdAt AND _id < c._id)
 * which the { user, createdAt, _id } index answers directly, so it's equally
 * fast on page 1 and page 1000.
 *
 * Trade-off: no "jump to page 7". That's fine for feeds and dashboards ("Load more").
 */
const mongoose = require("mongoose");
const AppError = require("./AppError");

// Opaque to the client: base64url of "isoDate|objectId". Clients just send it back.
const encodeCursor = (doc) => Buffer.from(`${doc.createdAt.toISOString()}|${doc._id}`).toString("base64url");

const decodeCursor = (cursor) => {
    try {
        const [iso, id] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
        const createdAt = new Date(iso);
        if (Number.isNaN(createdAt.getTime()) || !mongoose.isValidObjectId(id)) throw new Error();
        return { createdAt, _id: new mongoose.Types.ObjectId(id) };
    } catch {
        throw AppError.badRequest("Invalid cursor");
    }
};

/**
 * Lists one user's documents, newest first, using an aggregation pipeline.
 *
 * Why aggregation and not find()? We want `questionCount` (the array SIZE)
 * WITHOUT sending the whole questions array over the wire. $project with
 * $size computes it inside MongoDB.
 *
 * GOTCHA: aggregate() does NOT cast types like find() does. A string user id
 * would silently match nothing, so it's converted to an ObjectId by hand.
 */
const paginateUserList = async (Model, { userId, limit, cursor, project }) => {
    const match = { user: new mongoose.Types.ObjectId(String(userId)) };

    if (cursor) {
        const c = decodeCursor(cursor);
        match.$or = [{ createdAt: { $lt: c.createdAt } }, { createdAt: c.createdAt, _id: { $lt: c._id } }];
    }

    const docs = await Model.aggregate([
        { $match: match },
        { $sort: { createdAt: -1, _id: -1 } },
        { $limit: limit + 1 }, // fetch ONE extra to know whether another page exists
        { $project: { createdAt: 1, updatedAt: 1, ...project } },
    ]);

    const hasMore = docs.length > limit;
    const items = hasMore ? docs.slice(0, limit) : docs;

    return {
        items,
        pageInfo: {
            hasMore,
            nextCursor: hasMore ? encodeCursor(items[items.length - 1]) : null,
        },
    };
};

module.exports = { paginateUserList, encodeCursor, decodeCursor };
