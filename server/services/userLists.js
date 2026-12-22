/**
 * Dashboard lists = pagination (Phase 2) + cache (Phase 3).
 *
 * Only the FIRST page is cached: it's what the dashboard loads every time,
 * while deeper pages are rare. Caching every cursor would fill Redis with
 * entries that are almost never read again.
 *
 * The cache is invalidated (version bump) whenever the user's list changes:
 * create, delete, add questions, interview completed.
 */
const cache = require("./cache");
const { paginateUserList } = require("../utils/pagination");

const LIST_TTL_SECONDS = 60; // safety net: even a missed invalidation is fixed within a minute

const namespaceFor = (type, userId) => `list:${type}:${userId}`;

const listUserItems = async (Model, { type, userId, limit, cursor, project, res }) => {
    const run = () => paginateUserList(Model, { userId, limit, cursor, project });

    if (cursor) return run();

    const ns = namespaceFor(type, userId);
    const version = await cache.getVersion(ns);
    return cache.wrap(`${ns}:v${version}:limit${limit}`, LIST_TTL_SECONDS, run, {
        // X-Cache: HIT/MISS/BYPASS lets you SEE caching work in the browser's network tab.
        onStatus: (status) => res?.setHeader("X-Cache", status),
        name: "list",
    });
};

const invalidateUserList = (type, userId) => cache.invalidate(namespaceFor(type, userId));

module.exports = { listUserItems, invalidateUserList };
