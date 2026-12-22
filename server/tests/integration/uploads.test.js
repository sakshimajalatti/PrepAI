const fs = require("fs");
const request = require("supertest");
const app = require("../../app");
const { initStorage } = require("../../services/storage");
const env = require("../../config/env");
const { useTestDB } = require("../helpers/db");

useTestDB();

// Smallest valid PNG: a 1x1 transparent pixel.
const PNG_1PX = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64"
);

beforeAll(() => initStorage()); // creates the temp UPLOAD_DIR from tests/setup/env.js
afterAll(() => fs.rmSync(env.UPLOAD_DIR, { recursive: true, force: true }));

describe("image upload", () => {
    it("stores a real PNG under a server-generated name and serves it back", async () => {
        const res = await request(app)
            .post("/api/v1/auth/upload-image")
            .attach("image", PNG_1PX, { filename: "../../evil name.png", contentType: "image/png" })
            .expect(200);

        const key = res.body.imageUrl.split("/uploads/")[1];
        expect(key).toMatch(/^\d+-[0-9a-f-]{36}\.png$/); // the client's filename is ignored

        const file = await request(app).get(`/uploads/${key}`).expect(200);
        expect(file.headers["content-type"]).toMatch(/image\/png/);
        expect(file.headers["cache-control"]).toMatch(/immutable/);
        expect(Buffer.compare(file.body, PNG_1PX)).toBe(0);
    });

    it("rejects a non-image disguised as image/png (magic-byte check)", async () => {
        const res = await request(app)
            .post("/api/v1/auth/upload-image")
            .attach("image", Buffer.from("<?php system($_GET['c']); ?>"), {
                filename: "shell.png",
                contentType: "image/png",
            })
            .expect(400);
        expect(res.body.success).toBe(false);
    });

    it("rejects disallowed types up front by their declared mimetype", async () => {
        await request(app)
            .post("/api/v1/auth/upload-image")
            .attach("image", Buffer.from("MZ...."), {
                filename: "app.exe",
                contentType: "application/octet-stream",
            })
            .expect(400);
    });

    it("rejects files over 2 MB (413/400, never buffered without limit)", async () => {
        const big = Buffer.concat([PNG_1PX, Buffer.alloc(2 * 1024 * 1024 + 1)]);
        const res = await request(app)
            .post("/api/v1/auth/upload-image")
            .attach("image", big, { filename: "big.png", contentType: "image/png" });
        expect([400, 413]).toContain(res.status);
    });

    it.each(["..%2F..%2Fpackage.json", "server.js", "%2e%2e%2f.env"])(
        "blocks path traversal: /uploads/%s -> 404",
        async (key) => {
            await request(app).get(`/uploads/${key}`).expect(404);
        }
    );
});
