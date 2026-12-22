const fs = require("fs");
const nock = require("nock");
const { useTestDB } = require("../helpers/db");
const { createUser, auth } = require("../helpers/factories");
const { initStorage } = require("../../services/storage");
const env = require("../../config/env");

useTestDB();

const GROQ = "https://api.groq.com";
const GROQ_PATH = "/openai/v1/chat/completions";
const groqReply = (content) => ({ choices: [{ message: { role: "assistant", content } }] });

// Builds a minimal, valid PDF 1.4 buffer containing readable text for pdf-parse.
const buildMinimalPdf = (text) => {
    const safeText = text.replace(/[()\\]/g, "");
    const stream = `BT /F1 12 Tf 72 720 Td (${safeText}) Tj ET`;
    const objects = [
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n",
        "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        `5 0 obj\n<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream\nendobj\n`,
    ];

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (const obj of objects) {
        offsets.push(Buffer.byteLength(pdf));
        pdf += obj;
    }
    const xrefStart = Buffer.byteLength(pdf);
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i < offsets.length; i += 1) {
        pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
    return Buffer.from(pdf, "utf8");
};

const VALID_RESUME_PDF = buildMinimalPdf(
    "Jane Developer Software Engineer React Node.js MongoDB TaskFlow Project BS Computer Science"
);

const mockParsedResume = {
    name: "Jane Developer",
    summary: "Full stack engineer experienced in React and Node.js.",
    education: [{ degree: "BS Computer Science", institution: "State University", year: "2024" }],
    experience: [
        {
            title: "Software Engineer",
            company: "Acme Corp",
            duration: "2024-Present",
            highlights: ["Built REST APIs in Node.js"],
        },
    ],
    projects: [
        {
            name: "TaskFlow",
            description: "Real-time task board",
            technologies: ["React", "Node.js", "MongoDB"],
        },
    ],
    technicalSkills: ["React", "Node.js", "MongoDB", "react"], // duplicate casing must deduplicate
    tools: ["Git"],
    softSkills: ["Teamwork"],
    certifications: [],
};

let user;
let otherUser;

beforeAll(async () => {
    await initStorage();
    nock.disableNetConnect();
    nock.enableNetConnect(/127\.0\.0\.1|localhost/);
    user = await createUser();
    otherUser = await createUser();
});

afterEach(() => nock.cleanAll());
afterAll(() => {
    nock.enableNetConnect();
    fs.rmSync(env.UPLOAD_DIR, { recursive: true, force: true });
});

describe("Resume endpoints security & parsing", () => {
    it("requires authentication for /api/v1/resumes/me", async () => {
        const request = require("supertest");
        await request(require("../../app")).get("/api/v1/resumes/me").expect(401);
    });

    it("rejects non-PDF/DOCX files disguised with application/pdf mimetype BEFORE calling AI", async () => {
        const scope = nock(GROQ).post(GROQ_PATH).reply(200, groqReply("{}"));

        await auth(user.token)
            .post("/api/v1/resumes/upload")
            .attach("resume", Buffer.from("not a real pdf"), {
                filename: "fake.pdf",
                contentType: "application/pdf",
            })
            .expect(400);

        expect(scope.isDone()).toBe(false);
    });

    it("uploads a valid PDF, parses it via AI, hides internal fields, and streams preview securely", async () => {
        nock(GROQ)
            .post(GROQ_PATH)
            .reply(200, groqReply(JSON.stringify(mockParsedResume)));

        const uploadRes = await auth(user.token)
            .post("/api/v1/resumes/upload")
            .attach("resume", VALID_RESUME_PDF, {
                filename: "../../jane-resume.pdf",
                contentType: "application/pdf",
            })
            .expect(200);

        const resume = uploadRes.body.resume;
        expect(resume.parsedData.name).toBe("Jane Developer");
        expect(resume.parsedData.technicalSkills).toEqual(["React", "Node.js", "MongoDB"]);
        expect(resume.storageKey).toBeUndefined();
        expect(resume.rawText).toBeUndefined();

        // Owner can preview the PDF with strict privacy headers.
        const fileRes = await auth(user.token).get("/api/v1/resumes/file").expect(200);
        expect(fileRes.headers["content-type"]).toMatch(/application\/pdf/);
        expect(fileRes.headers["x-content-type-options"]).toBe("nosniff");
        expect(fileRes.headers["cache-control"]).toBe("private, no-store");

        // Owner can fetch extracted preview text.
        const textRes = await auth(user.token).get("/api/v1/resumes/preview-text").expect(200);
        expect(textRes.body.previewText).toContain("Jane Developer");

        // Another user cannot access this resume or its file (strict owner scoping).
        const otherMe = await auth(otherUser.token).get("/api/v1/resumes/me").expect(200);
        expect(otherMe.body.resume).toBeNull();
        await auth(otherUser.token).get("/api/v1/resumes/file").expect(404);
    });

    it("recommends role skills via AI and persists them to the user resume profile", async () => {
        const aiSkills = {
            role: "Full Stack Developer",
            summary: "End-to-end web development skills.",
            recommendedSkills: [
                { name: "React", category: "technical", importance: "essential", reason: "UI library" },
                { name: "Docker", category: "tool", importance: "important", reason: "Containers" },
                {
                    name: "System Design",
                    category: "concept",
                    importance: "important",
                    reason: "Scalability",
                },
            ],
        };
        nock(GROQ)
            .post(GROQ_PATH)
            .reply(200, groqReply(JSON.stringify(aiSkills)));

        const res = await auth(user.token)
            .post("/api/v1/resumes/recommend-skills")
            .send({ role: "Full Stack Developer", experienceLevel: "0-2 years" })
            .expect(200);

        expect(res.body.recommendedSkills).toHaveLength(3);
        expect(res.body.selectedSkills).toEqual(["React", "Docker", "System Design"]);
        expect(res.body.saved).toBe(true);

        // User can customize selected skills.
        const prefRes = await auth(user.token)
            .put("/api/v1/resumes/job-preference")
            .send({
                role: "Full Stack Developer",
                experienceLevel: "0-2 years",
                selectedSkills: ["React", "Docker", "GraphQL"],
            })
            .expect(200);
        expect(prefRes.body.jobPreference.selectedSkills).toEqual(["React", "Docker", "GraphQL"]);
    });

    it("runs skill gap analysis and ensures every target skill is classified", async () => {
        const aiGap = {
            matchPercentage: 140, // out-of-range -> controller must fall back to computed score
            summary: "Good frontend/backend base with container and API gaps.",
            matchedSkills: [
                { skill: "React", category: "technical", evidence: "Used in TaskFlow", priority: "low" },
            ],
            needsImprovementSkills: [],
            missingSkills: [{ skill: "Docker", category: "tool", evidence: "Not listed", priority: "high" }],
            // GraphQL intentionally omitted to verify deterministic gap coverage fallback.
            suggestions: [
                {
                    title: "Containerize TaskFlow",
                    description: "Add a Dockerfile and docker-compose setup.",
                    priority: "high",
                    relatedSkills: ["Docker"],
                },
            ],
        };
        nock(GROQ)
            .post(GROQ_PATH)
            .reply(200, groqReply(JSON.stringify(aiGap)));

        const res = await auth(user.token)
            .post("/api/v1/resumes/analyze-skill-gap")
            .send({ role: "Full Stack Developer", selectedSkills: ["React", "Docker", "GraphQL"] })
            .expect(200);

        const gap = res.body.skillGapAnalysis;
        expect(gap.matchedSkills.map((s) => s.skill)).toEqual(["React"]);
        expect(gap.missingSkills.map((s) => s.skill)).toEqual(["Docker", "GraphQL"]);
        expect(gap.matchPercentage).toBe(33); // 1 matched / 3 total
    });

    it("generates personalized interview questions across categories and difficulty levels", async () => {
        const aiPrep = {
            summary: "Covers TaskFlow architecture, Docker gaps, and behavioral scenarios.",
            questions: [
                {
                    question: "How does React reconciliation work?",
                    answer: "Uses virtual DOM diffing...",
                    category: "technical",
                    difficulty: "intermediate",
                    focusTag: "React",
                    rationale: "Core skill",
                },
                {
                    question: "Walk me through the architecture of TaskFlow.",
                    answer: "Describe frontend, API, and MongoDB schema...",
                    category: "project_experience",
                    difficulty: "beginner",
                    focusTag: "Project: TaskFlow",
                    rationale: "Based on your resume project",
                },
                {
                    question: "How would you Dockerize a Node.js API for production?",
                    answer: "Use multi-stage builds...",
                    category: "skill_gap",
                    difficulty: "advanced",
                    focusTag: "Docker",
                    rationale: "Addresses missing skill",
                },
                {
                    question: "Tell me about a tough bug you resolved.",
                    answer: "Use STAR format...",
                    category: "hr_behavioral",
                    difficulty: "intermediate",
                    focusTag: "Problem Solving",
                    rationale: "Behavioral assessment",
                },
            ],
        };
        nock(GROQ)
            .post(GROQ_PATH)
            .reply(200, groqReply(JSON.stringify(aiPrep)));

        const res = await auth(user.token)
            .post("/api/v1/resumes/generate-prep")
            .send({
                categories: ["technical", "project_experience", "skill_gap", "hr_behavioral"],
                difficulties: ["beginner", "intermediate", "advanced"],
                questionsPerCategory: 1,
            })
            .expect(200);

        expect(res.body.personalizedPrep.questions).toHaveLength(4);
    });

    it("deletes the user's resume cleanly", async () => {
        await auth(user.token).delete("/api/v1/resumes/me").expect(200);
        const res = await auth(user.token).get("/api/v1/resumes/me").expect(200);
        expect(res.body.resume).toBeNull();
    });
});
