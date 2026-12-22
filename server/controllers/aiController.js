const {
    conceptExplainPrompt,
    questionsAnswerPrompt,
    mockTestPrompt,
    mockInterviewQuestionsPrompt,
    mockInterviewFeedbackPrompt,
    studyMaterialPrompt,
    translateBatchPrompt,
} = require("../utils/prompts");
const mongoose = require("mongoose");
const MockInterview = require("../models/mockInterview");
const MockTest = require("../models/mockTest");

// Groq transport (timeouts, retries, circuit breaker) lives in services/ai/groqClient.js.
// AI calls go through the job queue (services/queue/aiQueue.js), which falls back to a direct call without Redis.
const { createHttpError, GROQ_MODEL } = require("../services/ai/groqClient");
const cache = require("../services/cache");
const { invalidateUserList } = require("../services/userLists");

const EXPLANATION_CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;
const TRANSLATION_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60;
const MEMORY_TRANSLATION_CACHE_MAX = 1500;
const memoryTranslationCache = new Map();
const { runAIJob } = require("../services/queue/aiQueue");

const getMemoryTranslation = (key) => {
    const entry = memoryTranslationCache.get(key);
    if (!entry) return null;
    // Refresh insertion order for basic LRU behavior.
    memoryTranslationCache.delete(key);
    memoryTranslationCache.set(key, entry);
    return entry;
};

const setMemoryTranslation = (key, value) => {
    if (memoryTranslationCache.has(key)) {
        memoryTranslationCache.delete(key);
    } else if (memoryTranslationCache.size >= MEMORY_TRANSLATION_CACHE_MAX) {
        const oldestKey = memoryTranslationCache.keys().next().value;
        if (oldestKey !== undefined) memoryTranslationCache.delete(oldestKey);
    }
    memoryTranslationCache.set(key, value);
};

// @desc Generate interview questions based on a topic
// @route POST /api/ai/generate-questions
// @access Private

const generateInterviewQuestion = async (req, res) => {
    try {
        const { role, experience, topicsToFocus, numberOfQuestions } = req.body;

        if (!role || !experience || !topicsToFocus || !numberOfQuestions) {
            return res.status(400).json({ message: "Please provide all required fields" });
        }

        const prompt = questionsAnswerPrompt(role, experience, topicsToFocus, numberOfQuestions);

        const data = await runAIJob(prompt, "array");

        if (!Array.isArray(data)) {
            throw createHttpError(
                502,
                "Groq API response format is invalid. Expected a JSON array of questions."
            );
        }

        res.status(200).json(data);
    } catch (error) {
        req.log.error({ err: error }, "Error generating interview questions");
        res.status(error.status || 500).json({ message: error.message || "Server Error" });
    }
};

// @desc Generate concept explanation
// @route POST /api/ai/generate-explanation
// @access Private
const generateConceptExplanation = async (req, res) => {
    try {
        const { question } = req.body;

        if (!question) {
            return res.status(400).json({ message: "Please provide the interview question" });
        }

        const prompt = conceptExplainPrompt(question);

        // CACHE: an explanation of the same question is the same for every
        // user, so generate it once and reuse it for 7 days. The key is a hash
        // of (model + full prompt): changing the prompt template or the model
        // automatically produces new keys, so stale answers are never served.
        // The validation runs INSIDE compute, so invalid AI output is never cached.
        const cacheKey = `ai:explain:${cache.hashKey(GROQ_MODEL, prompt)}`;
        const data = await cache.wrap(
            cacheKey,
            EXPLANATION_CACHE_TTL_SECONDS,
            async () => {
                const result = await runAIJob(prompt, "object");
                if (!result || typeof result !== "object" || Array.isArray(result)) {
                    throw createHttpError(
                        502,
                        "Groq API response format is invalid. Expected a JSON object."
                    );
                }
                return result;
            },
            { onStatus: (status) => res.setHeader("X-Cache", status), name: "ai" }
        );

        res.status(200).json(data);
    } catch (error) {
        req.log.error({ err: error }, "Error generating concept explanation");
        res.status(error.status || 500).json({ message: error.message || "Server Error" });
    }
};

// @desc Generate mock test MCQs based on role/topic/experience
// @route POST /api/ai/generate-mock-test
// @access Private
const generateMockTest = async (req, res) => {
    try {
        const { role, experience, topicsToFocus, note, numberOfQuestions } = req.body;

        if (!role || !experience || !topicsToFocus || !numberOfQuestions) {
            return res.status(400).json({ message: "Please provide all required fields" });
        }

        const prompt = mockTestPrompt(role, experience, topicsToFocus, note, numberOfQuestions);
        const data = await runAIJob(prompt, "array");

        if (!Array.isArray(data)) {
            throw createHttpError(502, "Groq API response format is invalid. Expected a JSON array of MCQs.");
        }

        const normalizedQuestions = data
            .map((item) => {
                const question = typeof item?.question === "string" ? item.question.trim() : "";
                const options = Array.isArray(item?.options)
                    ? item.options
                          .filter((option) => typeof option === "string")
                          .map((option) => option.trim())
                    : [];
                const correctOptionIndex = Number(item?.correctOptionIndex);
                const explanation = typeof item?.explanation === "string" ? item.explanation.trim() : "";

                if (
                    !question ||
                    options.length !== 4 ||
                    Number.isNaN(correctOptionIndex) ||
                    correctOptionIndex < 0 ||
                    correctOptionIndex > 3
                ) {
                    return null;
                }

                return {
                    question,
                    options,
                    correctOptionIndex,
                    explanation,
                };
            })
            .filter(Boolean);

        if (normalizedQuestions.length === 0) {
            throw createHttpError(502, "Groq API returned malformed mock test questions.");
        }

        res.status(200).json(normalizedQuestions);
    } catch (error) {
        req.log.error({ err: error }, "Error generating mock test questions");
        res.status(error.status || 500).json({ message: error.message || "Server Error" });
    }
};

// @desc Generate AI mock interview questions
// @route POST /api/ai/generate-mock-interview-questions
// @access Private
const generateMockInterviewQuestions = async (req, res) => {
    try {
        const { role, experience, topicsToFocus, note, numberOfQuestions } = req.body;

        if (!role || !experience || !topicsToFocus) {
            return res.status(400).json({ message: "Please provide all required fields" });
        }

        const safeCount = Math.max(5, Math.min(8, Number(numberOfQuestions) || 6));
        const prompt = mockInterviewQuestionsPrompt(role, experience, topicsToFocus, note, safeCount);

        const data = await runAIJob(prompt, "array");

        if (!Array.isArray(data)) {
            throw createHttpError(
                502,
                "Groq API response format is invalid. Expected a JSON array of interview questions."
            );
        }

        const questions = data
            .map((item) => ({
                question: typeof item?.question === "string" ? item.question.trim() : "",
            }))
            .filter((item) => item.question);

        if (questions.length < 5) {
            throw createHttpError(502, "Groq API returned too few interview questions.");
        }

        res.status(200).json(questions.slice(0, safeCount));
    } catch (error) {
        req.log.error({ err: error }, "Error generating mock interview questions");
        res.status(error.status || 500).json({ message: error.message || "Server Error" });
    }
};

// @desc Generate consolidated AI mock interview feedback
// @route POST /api/ai/generate-mock-interview-feedback
// @access Private
const generateMockInterviewFeedback = async (req, res) => {
    try {
        const { interviewId, qaPairs, bodyLanguageSummary } = req.body;

        if (!interviewId || !Array.isArray(qaPairs) || qaPairs.length === 0) {
            return res.status(400).json({ message: "Please provide interviewId and qaPairs." });
        }

        // Owner in the query (IDOR fix, found by tests/integration/ai.test.js): someone
        // else's interview is "not found" (404), not 401, which also revealed it existed.
        const interview = await MockInterview.findOne({ _id: interviewId, user: req.user.id });

        if (!interview) {
            return res.status(404).json({ message: "Interview session not found." });
        }

        const normalizedPairs = qaPairs
            .map((pair) => ({
                question: typeof pair?.question === "string" ? pair.question.trim() : "",
                userAnswer: typeof pair?.userAnswer === "string" ? pair.userAnswer.trim() : "",
            }))
            .filter((pair) => pair.question);

        if (normalizedPairs.length === 0) {
            return res.status(400).json({ message: "No valid question-answer pairs found." });
        }

        const safeBodyLanguageSummary =
            bodyLanguageSummary &&
            typeof bodyLanguageSummary === "object" &&
            !Array.isArray(bodyLanguageSummary)
                ? bodyLanguageSummary
                : interview.bodyLanguageSummary || null;

        const prompt = mockInterviewFeedbackPrompt({
            role: interview.role,
            experience: interview.experience,
            topicsToFocus: interview.topicsToFocus,
            note: interview.note,
            qaPairs: normalizedPairs,
            bodyLanguageSummary: safeBodyLanguageSummary,
        });

        const feedback = await runAIJob(prompt, "object");

        if (!feedback || typeof feedback !== "object" || Array.isArray(feedback)) {
            throw createHttpError(
                502,
                "Groq API response format is invalid. Expected a JSON object for feedback."
            );
        }

        interview.feedback = feedback;
        if (safeBodyLanguageSummary) {
            interview.bodyLanguageSummary = safeBodyLanguageSummary;
        }
        interview.status = "completed";
        interview.completedAt = new Date();
        await interview.save();
        await invalidateUserList("mock-interviews", req.user.id); // status shown on dashboard changed

        res.status(200).json({
            success: true,
            feedback,
            bodyLanguageSummary: interview.bodyLanguageSummary || null,
        });
    } catch (error) {
        req.log.error({ err: error }, "Error generating mock interview feedback");
        res.status(error.status || 500).json({ message: error.message || "Server Error" });
    }
};

// ---------- Personalized study material ----------

const STUDY_RESOURCE_TYPES = ["youtube", "article", "documentation", "practice"];

const truncateText = (value, maxLength = 300) => {
    const text = typeof value === "string" ? value.trim() : "";
    return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
};

const buildYouTubeSearchUrl = (query) =>
    `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

const buildWebSearchUrl = (query) => `https://www.google.com/search?q=${encodeURIComponent(query)}`;

const toSafeHttpUrl = (value) => {
    if (typeof value !== "string" || !value.trim()) return "";

    try {
        const parsed = new URL(value.trim());
        return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
    } catch {
        return "";
    }
};

// Normalizes the AI output and guarantees every resource has a working link.
// YouTube links are always search links (AI-generated video URLs are unreliable).
const normalizeStudyMaterial = (raw, performanceSummary) => {
    const focusAreas = (Array.isArray(raw?.focusAreas) ? raw.focusAreas : [])
        .slice(0, 6)
        .map((area) => {
            const topic = truncateText(area?.topic, 120);
            if (!topic) return null;

            const resources = (Array.isArray(area?.resources) ? area.resources : [])
                .slice(0, 5)
                .map((resource) => {
                    const title = truncateText(resource?.title, 150);
                    const searchQuery = truncateText(resource?.searchQuery, 150) || title || topic;
                    if (!title && !searchQuery) return null;

                    const type = STUDY_RESOURCE_TYPES.includes(resource?.type) ? resource.type : "article";
                    const searchUrl =
                        type === "youtube"
                            ? buildYouTubeSearchUrl(searchQuery)
                            : buildWebSearchUrl(searchQuery);
                    const directUrl = type === "youtube" ? "" : toSafeHttpUrl(resource?.url);

                    return {
                        type,
                        title: title || searchQuery,
                        description: truncateText(resource?.description, 250),
                        searchQuery,
                        url: directUrl || searchUrl,
                        searchUrl,
                        isDirectLink: Boolean(directUrl),
                    };
                })
                .filter(Boolean);

            if (resources.length === 0) return null;

            return {
                topic,
                reason: truncateText(area?.reason, 300),
                resources,
            };
        })
        .filter(Boolean);

    return {
        summary: truncateText(raw?.summary, 600),
        performanceSummary,
        focusAreas,
        generatedAt: new Date().toISOString(),
    };
};

const buildMockTestStudyContext = (mockTest, answers) => {
    const safeAnswers = answers && typeof answers === "object" ? answers : {};
    const questions = Array.isArray(mockTest.questions) ? mockTest.questions : [];

    let correctCount = 0;
    const incorrectQuestions = [];

    questions.forEach((item, index) => {
        const rawSelected = safeAnswers[index];
        const selected =
            rawSelected === undefined || rawSelected === null || rawSelected === ""
                ? null
                : Number(rawSelected);

        if (selected === item.correctOptionIndex) {
            correctCount += 1;
            return;
        }

        incorrectQuestions.push({
            question: truncateText(item.question),
            correctAnswer: truncateText(item.options?.[item.correctOptionIndex], 200),
            candidateAnswer:
                selected !== null && Number.isInteger(selected) && item.options?.[selected]
                    ? truncateText(item.options[selected], 200)
                    : "Not attempted",
        });
    });

    return {
        sourceLabel: "multiple-choice mock test",
        performanceSummary: `Scored ${correctCount} out of ${questions.length} in the mock test.`,
        weakAreas: { incorrectQuestions: incorrectQuestions.slice(0, 15) },
    };
};

const buildMockInterviewStudyContext = (interview) => {
    const feedback = interview.feedback || {};
    const perQuestion = Array.isArray(feedback.perQuestionFeedback) ? feedback.perQuestionFeedback : [];

    const weakAnswers = perQuestion
        .filter((item) => {
            const rating = Number(item?.rating);
            return Number.isNaN(rating) || rating < 7;
        })
        .slice(0, 10)
        .map((item) => ({
            question: truncateText(item?.question),
            rating: item?.rating ?? "N/A",
            feedback: truncateText(item?.feedback),
        }));

    const improvements = (Array.isArray(feedback.improvements) ? feedback.improvements : [])
        .filter((item) => typeof item === "string")
        .slice(0, 8)
        .map((item) => truncateText(item, 200));

    const rating = feedback.overallRating ?? "N/A";

    return {
        sourceLabel: "AI mock interview",
        performanceSummary: `Overall interview rating ${rating}/10.`,
        weakAreas: { improvementsSuggested: improvements, weakAnswers },
    };
};

// @desc Generate personalized study material after a mock test or mock interview
// @route POST /api/ai/generate-study-material
// @access Private
const generateStudyMaterial = async (req, res) => {
    try {
        const { sourceType, sourceId, answers } = req.body;

        if (!["mock-test", "mock-interview"].includes(sourceType) || !sourceId) {
            return res.status(400).json({ message: "Please provide a valid sourceType and sourceId." });
        }

        if (!mongoose.isValidObjectId(sourceId)) {
            return res.status(400).json({ message: "Invalid sourceId." });
        }

        const Model = sourceType === "mock-test" ? MockTest : MockInterview;
        const record = await Model.findOne({ _id: sourceId, user: req.user.id }); // owner-scoped (IDOR)

        if (!record) {
            return res.status(404).json({ message: "Session not found." });
        }

        let context;
        if (sourceType === "mock-test") {
            context = buildMockTestStudyContext(record, answers);
        } else {
            if (!record.feedback) {
                return res.status(400).json({
                    message: "Please finish the interview to get feedback before generating study material.",
                });
            }
            context = buildMockInterviewStudyContext(record);
        }

        const prompt = studyMaterialPrompt({
            sourceLabel: context.sourceLabel,
            role: record.role,
            experience: record.experience,
            topicsToFocus: record.topicsToFocus,
            performanceSummary: context.performanceSummary,
            weakAreas: context.weakAreas,
        });

        const data = await runAIJob(prompt, "object");

        if (!data || typeof data !== "object" || Array.isArray(data)) {
            throw createHttpError(
                502,
                "Groq API response format is invalid. Expected a JSON object for study material."
            );
        }

        const studyMaterial = normalizeStudyMaterial(data, context.performanceSummary);

        if (studyMaterial.focusAreas.length === 0) {
            throw createHttpError(502, "Groq API returned no usable study material. Please try again.");
        }

        // updateOne avoids re-validating unrelated fields on older documents.
        await Model.updateOne({ _id: record._id }, { $set: { studyMaterial } });

        res.status(200).json({ success: true, studyMaterial });
    } catch (error) {
        req.log.error({ err: error }, "Error generating study material");
        res.status(error.status || 500).json({ message: error.message || "Server Error" });
    }
};

// @desc Translate a batch of dynamic UI/AI-generated strings into the selected website language
// @route POST /api/v1/ai/translate-batch
// @access Private
const translateBatch = async (req, res) => {
    try {
        const { targetLanguage, texts } = req.body;

        if (targetLanguage === "en") {
            return res.status(200).json({
                targetLanguage,
                translations: texts,
                stats: { total: texts.length, cached: texts.length, translated: 0 },
            });
        }

        const results = new Array(texts.length);
        const missingMap = new Map(); // uniqueText -> [indices]
        let cachedCount = 0;

        // 1. Check in-memory and Redis caches per string so repeated content never hits Groq.
        await Promise.all(
            texts.map(async (rawText, idx) => {
                const text = typeof rawText === "string" ? rawText : "";
                if (!text.trim()) {
                    results[idx] = text;
                    cachedCount += 1;
                    return;
                }

                const cacheKey = `ai:tr:${targetLanguage}:${cache.hashKey(GROQ_MODEL, targetLanguage, text)}`;

                const memHit = getMemoryTranslation(cacheKey);
                if (typeof memHit === "string") {
                    results[idx] = memHit;
                    cachedCount += 1;
                    return;
                }

                const redisHit = await cache.get(cacheKey);
                if (typeof redisHit === "string") {
                    setMemoryTranslation(cacheKey, redisHit);
                    results[idx] = redisHit;
                    cachedCount += 1;
                    return;
                }

                if (!missingMap.has(text)) {
                    missingMap.set(text, { cacheKey, indices: [] });
                }
                missingMap.get(text).indices.push(idx);
            })
        );

        const missingEntries = Array.from(missingMap.entries());

        if (missingEntries.length === 0) {
            res.setHeader("X-Cache", "HIT");
            return res.status(200).json({
                targetLanguage,
                translations: results,
                stats: { total: texts.length, cached: cachedCount, translated: 0 },
            });
        }

        res.setHeader("X-Cache", cachedCount > 0 ? "PARTIAL" : "MISS");

        // 2. Translate all uncached unique strings in a single Groq request.
        const toTranslate = missingEntries.map(([text]) => text);
        const prompt = translateBatchPrompt(targetLanguage, toTranslate);
        const aiResult = await runAIJob(prompt, "array");

        if (!Array.isArray(aiResult) || aiResult.length !== toTranslate.length) {
            throw createHttpError(
                502,
                "AI translation service returned an unexpected format. Please try again."
            );
        }

        const cacheWrites = [];
        missingEntries.forEach(([originalText, meta], i) => {
            const translated =
                typeof aiResult[i] === "string" && aiResult[i].trim() ? aiResult[i] : originalText;
            meta.indices.forEach((idx) => {
                results[idx] = translated;
            });

            if (translated !== originalText || aiResult[i] === originalText) {
                setMemoryTranslation(meta.cacheKey, translated);
                cacheWrites.push(cache.set(meta.cacheKey, translated, TRANSLATION_CACHE_TTL_SECONDS));
            }
        });

        await Promise.allSettled(cacheWrites);

        return res.status(200).json({
            targetLanguage,
            translations: results,
            stats: { total: texts.length, cached: cachedCount, translated: toTranslate.length },
        });
    } catch (error) {
        req.log.error({ err: error }, "Error translating dynamic content");
        res.status(error.status || 500).json({
            message: error.message || "Failed to translate content. Please try again.",
        });
    }
};

module.exports = {
    generateInterviewQuestion,
    generateConceptExplanation,
    generateMockTest,
    generateMockInterviewQuestions,
    generateMockInterviewFeedback,
    generateStudyMaterial,
    translateBatch,
};
