/**
 * File storage abstraction: local disk OR S3-compatible object storage (self-hosted).
 *
 * WHY MOVE FILES OFF THE LOCAL DISK:
 *  - Run 2+ API instances (or containers) and an image uploaded to instance A
 *    is missing on instance B.
 *  - Containers are disposable: redeploying a container wipes its filesystem.
 *  - The API server becomes STATELESS (all state lives in Mongo, Redis and
 *    object storage), and stateless services can be scaled, replaced and moved freely.
 *    This is the key idea behind horizontal scaling.
 *
 * S3 is Amazon's object-storage API, and it has become the industry STANDARD
 * protocol. Many self-hosted servers speak it (RustFS, Garage, SeaweedFS; MinIO
 * did until it was archived in 2026). We run RustFS on YOUR machine (see
 * docker-compose.yml), with no cloud involved. Because the code only uses the
 * standard S3 SDK, swapping servers is a config change. That already happened
 * once: MinIO's images disappeared and nothing in this file changed.
 *
 * STRATEGY PATTERN: controllers call storage.save()/storage.stream() and don't
 * know or care which backend is active (STORAGE_DRIVER=local|s3).
 *
 * SERVING: files are always served via the API at /uploads/<key>. The bucket
 * stays PRIVATE (no public URLs), so the API can add auth or caching later, and
 * existing image URLs keep working whichever driver is active.
 */
const fs = require("fs");
const path = require("path");
const {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
    HeadBucketCommand,
    CreateBucketCommand,
} = require("@aws-sdk/client-s3");
const env = require("../config/env");
const logger = require("../config/logger");

const UPLOAD_DIR = env.UPLOAD_DIR; // default server/uploads (config/env.js)

// ---------------- local driver ----------------
const localDriver = {
    name: "local",
    async init() {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    },
    async save(key, buffer) {
        await fs.promises.writeFile(path.join(UPLOAD_DIR, key), buffer);
    },
    /** Returns { stream, contentType } or null if the file doesn't exist. */
    async stream(key) {
        const filePath = path.join(UPLOAD_DIR, key);
        try {
            await fs.promises.access(filePath);
        } catch {
            return null;
        }
        return { stream: fs.createReadStream(filePath), contentType: undefined };
    },
    async remove(key) {
        try {
            await fs.promises.unlink(path.join(UPLOAD_DIR, key));
        } catch (err) {
            if (err?.code !== "ENOENT") throw err;
        }
    },
};

// ---------------- S3-compatible driver (RustFS / Garage / SeaweedFS / ...) ----------------
const createS3Driver = () => {
    const client = new S3Client({
        endpoint: env.S3_ENDPOINT,
        region: env.S3_REGION,
        credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
        // Self-hosted stores use http://host:9000/<bucket>/<key> ("path style") instead of
        // bucket.host subdomains, which need DNS setup.
        forcePathStyle: true,
    });
    const Bucket = env.S3_BUCKET;

    return {
        name: "s3",
        async init() {
            try {
                await client.send(new HeadBucketCommand({ Bucket }));
            } catch {
                await client.send(new CreateBucketCommand({ Bucket }));
                logger.info({ bucket: Bucket }, "Created storage bucket");
            }
        },
        async save(key, buffer, contentType) {
            await client.send(
                new PutObjectCommand({ Bucket, Key: key, Body: buffer, ContentType: contentType })
            );
        },
        async stream(key) {
            try {
                const obj = await client.send(new GetObjectCommand({ Bucket, Key: key }));
                return { stream: obj.Body, contentType: obj.ContentType };
            } catch (err) {
                if (err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404) {
                    // MIGRATION FALLBACK: images uploaded before the switch to
                    // object storage are still on local disk, so look there too.
                    return localDriver.stream(key);
                }
                throw err;
            }
        },
        async remove(key) {
            try {
                await client.send(new DeleteObjectCommand({ Bucket, Key: key }));
            } catch (err) {
                if (err?.name !== "NoSuchKey" && err?.$metadata?.httpStatusCode !== 404) throw err;
            }
        },
    };
};

const driver = env.STORAGE_DRIVER === "s3" ? createS3Driver() : localDriver;

/**
 * Retries for a short while: in Kubernetes there's no `depends_on`, so the API
 * can start before object storage is listening. Without retries it crashes,
 * and the kubelet restarts it with a growing delay (CrashLoopBackOff), which
 * works but makes cold starts slow and noisy.
 */
const initStorage = async ({ attempts = 10, delayMs = 2_000 } = {}) => {
    for (let attempt = 1; ; attempt += 1) {
        try {
            await driver.init();
            logger.info({ driver: driver.name }, "File storage ready");
            return;
        } catch (err) {
            if (attempt >= attempts) throw err;
            logger.warn({ err: err.message, attempt }, "File storage not reachable yet, retrying");
            await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
    }
};

module.exports = {
    initStorage,
    save: (...args) => driver.save(...args),
    stream: (...args) => driver.stream(...args),
    remove: (...args) => driver.remove(...args),
    driverName: driver.name,
};
