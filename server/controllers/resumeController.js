const crypto = require("crypto");
const Resume = require("../models/resume");
const MockInterview = require("../models/mockInterview");
const AppError = require("../utils/AppError");
const storage = require("../services/storage");
const { invalidateUserList } = require("../services/userLists");
const { detectResumeType, RESUME_TYPES } = require("../middlewares/uploadMiddleware");
const { extractResumeText, MAX_EXTRACTED_CHARS } = require("../services/resumeParser");
const { runAIJob } = require("../services/queue/aiQueue");
const { createHttpError } = require("../services/ai/groqClient");
const {
    resumeParsePrompt,
    roleSkillsRecommendationPrompt,
    skillGapAnalysisPrompt,
    personalizedInterviewPrepPrompt,
    resumeMockInterviewQuestionsPrompt,
} = require("../utils/prompts");

// ---------- Normalization helpers (never trust raw LLM output) ----------

const truncate = (value, maxLength = 300) => {
    const text = typeof value === "string" ? value.trim() : "";
    return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
};

const normalizeStringList = (arr, maxItems = 30, maxLen = 80) => {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const result = [];
    for (const item of arr) {
        const cleaned = truncate(item, maxLen);
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(cleaned);
        if (result.length >= maxItems) break;
    }
    return result;
};

const normalizeParsedResume = (raw) => {
    const education = (Array.isArray(raw?.education) ? raw.education : [])
        .slice(0, 10)
        .map((edu) => ({
            degree: truncate(edu?.degree, 160),
            institution: truncate(edu?.institution, 160),
            year: truncate(edu?.year, 60),
            gpa: truncate(edu?.gpa, 40),
            details: truncate(edu?.details, 300),
        }))
        .filter((edu) => edu.degree || edu.institution);

    const experience = (Array.isArray(raw?.experience) ? raw.experience : [])
        .slice(0, 12)
        .map((exp) => ({
            title: truncate(exp?.title, 140),
            company: truncate(exp?.company, 140),
            duration: truncate(exp?.duration, 80),
            location: truncate(exp?.location, 100),
            highlights: normalizeStringList(exp?.highlights, 8, 320),
        }))
        .filter((exp) => exp.title || exp.company);

    const projects = (Array.isArray(raw?.projects) ? raw.projects : [])
        .slice(0, 12)
        .map((proj) => ({
            name: truncate(proj?.name, 140),
            description: truncate(proj?.description, 400),
            technologies: normalizeStringList(proj?.technologies, 15, 60),
            highlights: normalizeStringList(proj?.highlights, 6, 300),
        }))
        .filter((proj) => proj.name || proj.description);

    return {
        name: truncate(raw?.name, 120),
        summary: truncate(raw?.summary, 800),
        education,
        experience,
        projects,
        technicalSkills: normalizeStringList(raw?.technicalSkills, 50, 80),
        tools: normalizeStringList(raw?.tools, 40, 80),
        softSkills: normalizeStringList(raw?.softSkills, 25, 80),
        certifications: normalizeStringList(raw?.certifications, 20, 150),
    };
};

const SKILL_CATEGORIES = ["technical", "tool", "concept"];
const SKILL_IMPORTANCE = ["essential", "important", "nice-to-have"];
const PRIORITY_LEVELS = ["high", "medium", "low"];
const PREP_CATEGORIES = ["technical", "project_experience", "skill_gap", "hr_behavioral"];
const DIFFICULTY_LEVELS = ["beginner", "intermediate", "advanced"];

const normalizeRecommendedSkills = (raw) => {
    const items = Array.isArray(raw?.recommendedSkills) ? raw.recommendedSkills : [];
    const seen = new Set();
    const recommendedSkills = [];

    for (const item of items) {
        const name = truncate(item?.name, 80);
        if (!name) continue;
        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        recommendedSkills.push({
            name,
            category: SKILL_CATEGORIES.includes(item?.category) ? item.category : "technical",
            importance: SKILL_IMPORTANCE.includes(item?.importance) ? item.importance : "important",
            reason: truncate(item?.reason, 240),
        });

        if (recommendedSkills.length >= 30) break;
    }

    return {
        summary: truncate(raw?.summary, 400),
        recommendedSkills,
    };
};

const normalizeSkillGapItems = (items, defaultPriority) => {
    if (!Array.isArray(items)) return [];
    const seen = new Set();
    const normalized = [];

    for (const item of items) {
        const skill = truncate(item?.skill, 80);
        if (!skill) continue;
        const key = skill.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        normalized.push({
            skill,
            category: SKILL_CATEGORIES.includes(item?.category) ? item.category : "technical",
            evidence: truncate(item?.evidence, 240),
            suggestion: truncate(item?.suggestion, 280),
            priority: PRIORITY_LEVELS.includes(item?.priority) ? item.priority : defaultPriority,
        });

        if (normalized.length >= 60) break;
    }

    return normalized;
};

const normalizeSkillGapAnalysis = (raw, targetRole, targetSkills) => {
    const matchedSkills = normalizeSkillGapItems(raw?.matchedSkills, "low");
    const needsImprovementSkills = normalizeSkillGapItems(raw?.needsImprovementSkills, "medium");
    const missingSkills = normalizeSkillGapItems(raw?.missingSkills, "high");

    // Deduplicate across buckets (highest precedence: matched > needsImprovement > missing).
    const used = new Set(matchedSkills.map((s) => s.skill.toLowerCase()));
    const cleanNeedsImprovement = needsImprovementSkills.filter((s) => {
        const key = s.skill.toLowerCase();
        if (used.has(key)) return false;
        used.add(key);
        return true;
    });
    const cleanMissing = missingSkills.filter((s) => {
        const key = s.skill.toLowerCase();
        if (used.has(key)) return false;
        used.add(key);
        return true;
    });

    // Ensure every requested target skill appears in at least one bucket.
    for (const target of targetSkills) {
        const key = target.toLowerCase();
        if (!used.has(key)) {
            used.add(key);
            cleanMissing.push({
                skill: target,
                category: "technical",
                evidence: "Not clearly demonstrated in the resume.",
                suggestion: `Build hands-on familiarity with ${target} and add concrete project evidence to your resume.`,
                priority: "medium",
            });
        }
    }

    const total = matchedSkills.length + cleanNeedsImprovement.length + cleanMissing.length;
    const rawPct = Number(raw?.matchPercentage);
    const computedPct =
        total > 0
            ? Math.round(((matchedSkills.length + cleanNeedsImprovement.length * 0.5) / total) * 100)
            : 0;
    const matchPercentage =
        !Number.isNaN(rawPct) && rawPct >= 0 && rawPct <= 100 ? Math.round(rawPct) : computedPct;

    const suggestions = (Array.isArray(raw?.suggestions) ? raw.suggestions : [])
        .slice(0, 8)
        .map((s) => ({
            title: truncate(s?.title, 120),
            description: truncate(s?.description, 400),
            priority: PRIORITY_LEVELS.includes(s?.priority) ? s.priority : "medium",
            relatedSkills: normalizeStringList(s?.relatedSkills, 6, 60),
        }))
        .filter((s) => s.title || s.description);

    return {
        targetRole,
        matchPercentage,
        summary: truncate(raw?.summary, 600),
        matchedSkills,
        needsImprovementSkills: cleanNeedsImprovement,
        missingSkills: cleanMissing,
        suggestions,
        analyzedAt: new Date(),
    };
};

const normalizePersonalizedQuestions = (raw) => {
    const items = Array.isArray(raw?.questions) ? raw.questions : [];
    const questions = items
        .slice(0, 30)
        .map((item) => {
            const question = truncate(item?.question, 800);
            const answer = typeof item?.answer === "string" ? item.answer.trim().slice(0, 6000) : "";
            if (!question) return null;

            return {
                question,
                answer,
                category: PREP_CATEGORIES.includes(item?.category) ? item.category : "technical",
                difficulty: DIFFICULTY_LEVELS.includes(item?.difficulty) ? item.difficulty : "intermediate",
                focusTag: truncate(item?.focusTag, 80),
                rationale: truncate(item?.rationale, 240),
            };
        })
        .filter(Boolean);

    return {
        summary: truncate(raw?.summary, 500),
        questions,
    };
};

const sanitizeDisplayFilename = (filename) => {
    const base = String(filename || "resume")
        .replace(/[/\\]/g, "_")
        .replace(/[^\w.\- ()]/g, "")
        .trim();
    return base.slice(0, 120) || "resume";
};

const toPublicResume = (doc) => {
    if (!doc) return null;
    const obj = doc.toObject ? doc.toObject() : { ...doc };
    delete obj.storageKey;
    delete obj.rawText;
    return obj;
};

// ---------- Middleware: validate & extract resume text BEFORE AI quota/limit ----------

const validateAndExtractResume = async (req, res, next) => {
    if (!req.file) {
        throw AppError.badRequest("Please select a PDF or DOCX resume file to upload.");
    }

    const realType = detectResumeType(req.file.buffer);
    if (!realType) {
        throw AppError.badRequest(
            "Invalid file content. Please upload a genuine PDF (.pdf) or Word (.docx) document."
        );
    }

    const extracted = await extractResumeText(req.file.buffer, realType);
    req.resumeUploadMeta = {
        realType,
        originalFilename: sanitizeDisplayFilename(req.file.originalname),
        fileSize: req.file.size,
        buffer: req.file.buffer,
        ...extracted,
    };
    next();
};

// ---------- Controllers ----------

// @desc    Get the authenticated user's uploaded resume & prep state
// @route   GET /api/v1/resumes/me
// @access  Private
const getMyResume = async (req, res) => {
    const resume = await Resume.findOne({ user: req.user.id });
    res.status(200).json({ success: true, resume: toPublicResume(resume) });
};

// @desc    Upload (or replace) a PDF/DOCX resume and extract structured info via AI
// @route   POST /api/v1/resumes/upload
// @access  Private
const uploadResume = async (req, res) => {
    const { realType, originalFilename, fileSize, buffer, text, aiText, textLength } = req.resumeUploadMeta;
    const ext = RESUME_TYPES[realType];
    const storageKey = `resume-${Date.now()}-${crypto.randomUUID()}${ext}`;

    await storage.save(storageKey, buffer, realType);

    let parsedRaw;
    try {
        parsedRaw = await runAIJob(resumeParsePrompt(aiText), "object");
        if (!parsedRaw || typeof parsedRaw !== "object" || Array.isArray(parsedRaw)) {
            throw createHttpError(502, "AI service returned an invalid resume parse response.");
        }
    } catch (err) {
        // Avoid leaving orphaned files if AI parsing fails.
        await storage.remove(storageKey).catch(() => {});
        throw err;
    }

    const parsedData = normalizeParsedResume(parsedRaw);
    const existing = await Resume.findOne({ user: req.user.id }).select("+storageKey");
    const oldStorageKey = existing?.storageKey;

    let savedResume;
    if (existing) {
        existing.originalFilename = originalFilename;
        existing.mimeType = realType;
        existing.fileSize = fileSize;
        existing.storageKey = storageKey;
        existing.rawText = text;
        existing.textLength = textLength;
        existing.parsedData = parsedData;
        // Clear stale analysis and prep so users know to re-run against the updated resume.
        existing.skillGapAnalysis = {};
        existing.personalizedPrep = {};
        savedResume = await existing.save();

        if (oldStorageKey && oldStorageKey !== storageKey) {
            await storage.remove(oldStorageKey).catch((err) => {
                req.log?.warn({ err: err.message }, "Failed to remove replaced resume file");
            });
        }
    } else {
        savedResume = await Resume.create({
            user: req.user.id,
            originalFilename,
            mimeType: realType,
            fileSize,
            storageKey,
            rawText: text,
            textLength,
            parsedData,
        });
    }

    // Log only non-sensitive metadata (no raw resume text or PII).
    req.log?.info(
        {
            mimeType: realType,
            fileSize,
            textLength,
            replaced: Boolean(existing),
        },
        "Resume uploaded and parsed"
    );

    res.status(200).json({ success: true, resume: toPublicResume(savedResume) });
};

// @desc    Stream the authenticated user's own resume file for preview/download
// @route   GET /api/v1/resumes/file
// @access  Private (owner only)
const streamMyResumeFile = async (req, res) => {
    const resume = await Resume.findOne({ user: req.user.id }).select("+storageKey");
    if (!resume || !resume.storageKey) {
        throw AppError.notFound("No resume uploaded yet.");
    }

    const file = await storage.stream(resume.storageKey);
    if (!file) {
        throw AppError.notFound("Stored resume file not found. Please re-upload your resume.");
    }

    const isPdf = resume.mimeType === "application/pdf";
    const downloadName = isPdf ? "resume.pdf" : "resume.docx";
    const forceDownload = req.query.download === "1";

    res.setHeader("Content-Type", resume.mimeType);
    res.setHeader(
        "Content-Disposition",
        `${isPdf && !forceDownload ? "inline" : "attachment"}; filename="${downloadName}"`
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");

    file.stream.on("error", (err) => {
        req.log?.error({ err }, "Resume file stream failed");
        if (!res.headersSent) res.status(500).end();
    });
    file.stream.pipe(res);
};

// @desc    Get extracted plain text of the user's own resume (used for DOCX preview)
// @route   GET /api/v1/resumes/preview-text
// @access  Private (owner only)
const getMyResumePreviewText = async (req, res) => {
    const resume = await Resume.findOne({ user: req.user.id }).select("+rawText");
    if (!resume) {
        throw AppError.notFound("No resume uploaded yet.");
    }

    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).json({
        success: true,
        originalFilename: resume.originalFilename,
        mimeType: resume.mimeType,
        textLength: resume.textLength,
        previewText: resume.rawText || "",
    });
};

// @desc    Delete the authenticated user's uploaded resume and stored file
// @route   DELETE /api/v1/resumes/me
// @access  Private (owner only)
const deleteMyResume = async (req, res) => {
    const resume = await Resume.findOne({ user: req.user.id }).select("+storageKey");
    if (!resume) {
        throw AppError.notFound("No resume found to delete.");
    }

    const oldStorageKey = resume.storageKey;
    await resume.deleteOne();
    if (oldStorageKey) {
        await storage.remove(oldStorageKey).catch((err) => {
            req.log?.warn({ err: err.message }, "Failed to remove deleted resume file");
        });
    }

    res.status(200).json({ success: true, message: "Resume deleted successfully." });
};

// @desc    Recommend skills, tools and concepts for a target role using AI
// @route   POST /api/v1/resumes/recommend-skills
// @access  Private
const recommendSkillsForRole = async (req, res) => {
    const { role, experienceLevel } = req.body;
    const normalizedExp = experienceLevel || "0-2 years";

    const data = await runAIJob(roleSkillsRecommendationPrompt(role, normalizedExp), "object");
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw createHttpError(502, "AI service returned an invalid skill recommendation format.");
    }

    const { summary, recommendedSkills } = normalizeRecommendedSkills(data);
    if (recommendedSkills.length === 0) {
        throw createHttpError(502, "AI service returned no usable skill recommendations. Please try again.");
    }

    const selectedSkills = recommendedSkills.map((s) => s.name);

    const resume = await Resume.findOne({ user: req.user.id });
    if (resume) {
        resume.jobPreference = {
            role,
            experienceLevel: normalizedExp,
            recommendedSkills,
            selectedSkills,
            updatedAt: new Date(),
        };
        await resume.save();
    }

    res.status(200).json({
        success: true,
        role,
        experienceLevel: normalizedExp,
        summary,
        recommendedSkills,
        selectedSkills,
        saved: Boolean(resume),
    });
};

// @desc    Save user's customized job preference and selected skills
// @route   PUT /api/v1/resumes/job-preference
// @access  Private
const updateJobPreference = async (req, res) => {
    const { role, experienceLevel, selectedSkills } = req.body;
    const cleanedSkills = normalizeStringList(selectedSkills, 60, 80);

    const resume = await Resume.findOne({ user: req.user.id });
    if (!resume) {
        return res.status(200).json({
            success: true,
            saved: false,
            jobPreference: {
                role: role || "",
                experienceLevel: experienceLevel || "0-2 years",
                recommendedSkills: [],
                selectedSkills: cleanedSkills,
                updatedAt: new Date(),
            },
        });
    }

    if (role !== undefined && role !== "") resume.jobPreference.role = role;
    if (experienceLevel !== undefined && experienceLevel !== "") {
        resume.jobPreference.experienceLevel = experienceLevel;
    }
    resume.jobPreference.selectedSkills = cleanedSkills;
    resume.jobPreference.updatedAt = new Date();
    await resume.save();

    res.status(200).json({
        success: true,
        saved: true,
        jobPreference: resume.jobPreference,
    });
};

// @desc    Compare extracted resume skills with selected job role skills using AI
// @route   POST /api/v1/resumes/analyze-skill-gap
// @access  Private
const analyzeSkillGap = async (req, res) => {
    const resume = await Resume.findOne({ user: req.user.id }).select("+rawText");
    if (!resume) {
        throw AppError.badRequest("Please upload your resume before running skill gap analysis.");
    }

    const targetRole = req.body.role || resume.jobPreference?.role;
    if (!targetRole) {
        throw AppError.badRequest("Please select or enter a target job role first.");
    }

    const rawTargetSkills =
        req.body.selectedSkills && req.body.selectedSkills.length > 0
            ? req.body.selectedSkills
            : resume.jobPreference?.selectedSkills?.length > 0
              ? resume.jobPreference.selectedSkills
              : (resume.jobPreference?.recommendedSkills || []).map((s) => s.name);

    const targetSkills = normalizeStringList(rawTargetSkills, 60, 80);
    if (targetSkills.length === 0) {
        throw AppError.badRequest(
            "Please recommend or add at least one target skill for the selected job role."
        );
    }

    const experienceLevel = resume.jobPreference?.experienceLevel || "0-2 years";
    const resumeExcerpt = (resume.rawText || "").slice(0, Math.min(8_000, MAX_EXTRACTED_CHARS));

    const prompt = skillGapAnalysisPrompt({
        role: targetRole,
        experienceLevel,
        targetSkills,
        parsedResume: resume.parsedData,
        resumeExcerpt,
    });

    const data = await runAIJob(prompt, "object");
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw createHttpError(502, "AI service returned an invalid skill gap analysis response.");
    }

    const skillGapAnalysis = normalizeSkillGapAnalysis(data, targetRole, targetSkills);
    resume.skillGapAnalysis = skillGapAnalysis;
    resume.jobPreference.role = targetRole;
    resume.jobPreference.selectedSkills = targetSkills;
    resume.jobPreference.updatedAt = new Date();
    await resume.save();

    res.status(200).json({ success: true, skillGapAnalysis });
};

// @desc    Generate personalized interview questions from resume + job preference + skill gaps
// @route   POST /api/v1/resumes/generate-prep
// @access  Private
const generatePersonalizedPrep = async (req, res) => {
    const resume = await Resume.findOne({ user: req.user.id });
    if (!resume) {
        throw AppError.badRequest("Please upload your resume before generating personalized questions.");
    }

    const targetRole = req.body.role || resume.jobPreference?.role;
    if (!targetRole) {
        throw AppError.badRequest("Please select or enter a target job role first.");
    }

    const experienceLevel = req.body.experienceLevel || resume.jobPreference?.experienceLevel || "0-2 years";
    const { categories, difficulties, questionsPerCategory } = req.body;
    const selectedSkills = resume.jobPreference?.selectedSkills || [];

    const prompt = personalizedInterviewPrepPrompt({
        role: targetRole,
        experienceLevel,
        parsedResume: resume.parsedData,
        selectedSkills,
        skillGap: resume.skillGapAnalysis,
        categories,
        difficulties,
        questionsPerCategory,
    });

    const data = await runAIJob(prompt, "object");
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw createHttpError(502, "AI service returned an invalid personalized questions response.");
    }

    const { summary, questions } = normalizePersonalizedQuestions(data);
    if (questions.length === 0) {
        throw createHttpError(502, "AI service returned no usable interview questions. Please try again.");
    }

    const personalizedPrep = {
        targetRole,
        experienceLevel,
        summary,
        questions,
        generatedAt: new Date(),
    };

    resume.personalizedPrep = personalizedPrep;
    await resume.save();

    res.status(200).json({ success: true, personalizedPrep });
};

// @desc    Start a personalized voice + body-language AI Mock Interview from the user's resume
// @route   POST /api/v1/resumes/start-interview
// @access  Private
const startResumeInterview = async (req, res) => {
    const resume = await Resume.findOne({ user: req.user.id });
    if (!resume) {
        throw AppError.badRequest("Please upload your resume before starting a resume-based interview.");
    }

    const targetRole =
        resume.jobPreference?.role || resume.personalizedPrep?.targetRole || "Software Engineer";
    const experienceLevel =
        resume.jobPreference?.experienceLevel || resume.personalizedPrep?.experienceLevel || "0-2 years";
    const selectedSkills = resume.jobPreference?.selectedSkills || [];
    const safeCount = Math.max(5, Math.min(8, Number(req.body?.numberOfQuestions) || 6));

    const prompt = resumeMockInterviewQuestionsPrompt({
        role: targetRole,
        experienceLevel,
        parsedResume: resume.parsedData,
        selectedSkills,
        skillGap: resume.skillGapAnalysis,
        numberOfQuestions: safeCount,
    });

    const data = await runAIJob(prompt, "array");
    if (!Array.isArray(data)) {
        throw createHttpError(502, "AI service returned an invalid resume interview questions response.");
    }

    const questions = data
        .map((item) =>
            typeof item === "string"
                ? item.trim()
                : typeof item?.question === "string"
                  ? item.question.trim()
                  : ""
        )
        .filter(Boolean)
        .slice(0, safeCount);

    if (questions.length < 5) {
        throw createHttpError(502, "AI service returned too few interview questions. Please try again.");
    }

    const topicsSummary =
        selectedSkills.length > 0
            ? selectedSkills.slice(0, 6).join(", ")
            : resume.parsedData?.technicalSkills?.slice(0, 6).join(", ") || "Resume projects & skills";

    const mockInterview = await MockInterview.create({
        user: req.user.id,
        role: targetRole,
        experience: experienceLevel,
        topicsToFocus: topicsSummary,
        note: `Personalized interview generated from resume (${resume.originalFilename || "resume"}).`,
        source: "resume",
        resumeId: resume._id,
        questions,
    });
    await invalidateUserList("mock-interviews", req.user.id);

    res.status(201).json({ success: true, mockInterview });
};

module.exports = {
    validateAndExtractResume,
    getMyResume,
    uploadResume,
    streamMyResumeFile,
    getMyResumePreviewText,
    deleteMyResume,
    recommendSkillsForRole,
    updateJobPreference,
    analyzeSkillGap,
    generatePersonalizedPrep,
    startResumeInterview,
};
