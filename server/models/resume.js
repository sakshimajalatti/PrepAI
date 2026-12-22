const mongoose = require("mongoose");

const educationSchema = new mongoose.Schema(
    {
        degree: { type: String, default: "" },
        institution: { type: String, default: "" },
        year: { type: String, default: "" },
        gpa: { type: String, default: "" },
        details: { type: String, default: "" },
    },
    { _id: false }
);

const experienceSchema = new mongoose.Schema(
    {
        title: { type: String, default: "" },
        company: { type: String, default: "" },
        duration: { type: String, default: "" },
        location: { type: String, default: "" },
        highlights: { type: [String], default: [] },
    },
    { _id: false }
);

const projectSchema = new mongoose.Schema(
    {
        name: { type: String, default: "" },
        description: { type: String, default: "" },
        technologies: { type: [String], default: [] },
        highlights: { type: [String], default: [] },
    },
    { _id: false }
);

const parsedDataSchema = new mongoose.Schema(
    {
        name: { type: String, default: "" },
        summary: { type: String, default: "" },
        education: { type: [educationSchema], default: [] },
        experience: { type: [experienceSchema], default: [] },
        projects: { type: [projectSchema], default: [] },
        technicalSkills: { type: [String], default: [] },
        tools: { type: [String], default: [] },
        softSkills: { type: [String], default: [] },
        certifications: { type: [String], default: [] },
    },
    { _id: false }
);

const recommendedSkillSchema = new mongoose.Schema(
    {
        name: { type: String, required: true },
        category: {
            type: String,
            enum: ["technical", "tool", "concept"],
            default: "technical",
        },
        importance: {
            type: String,
            enum: ["essential", "important", "nice-to-have"],
            default: "important",
        },
        reason: { type: String, default: "" },
    },
    { _id: false }
);

const jobPreferenceSchema = new mongoose.Schema(
    {
        role: { type: String, default: "" },
        experienceLevel: { type: String, default: "0-2 years" },
        recommendedSkills: { type: [recommendedSkillSchema], default: [] },
        selectedSkills: { type: [String], default: [] },
        updatedAt: { type: Date, default: null },
    },
    { _id: false }
);

const skillGapItemSchema = new mongoose.Schema(
    {
        skill: { type: String, required: true },
        category: {
            type: String,
            enum: ["technical", "tool", "concept"],
            default: "technical",
        },
        evidence: { type: String, default: "" },
        suggestion: { type: String, default: "" },
        priority: {
            type: String,
            enum: ["high", "medium", "low"],
            default: "medium",
        },
    },
    { _id: false }
);

const skillGapSuggestionSchema = new mongoose.Schema(
    {
        title: { type: String, default: "" },
        description: { type: String, default: "" },
        priority: {
            type: String,
            enum: ["high", "medium", "low"],
            default: "medium",
        },
        relatedSkills: { type: [String], default: [] },
    },
    { _id: false }
);

const skillGapAnalysisSchema = new mongoose.Schema(
    {
        targetRole: { type: String, default: "" },
        matchPercentage: { type: Number, min: 0, max: 100, default: 0 },
        summary: { type: String, default: "" },
        matchedSkills: { type: [skillGapItemSchema], default: [] },
        needsImprovementSkills: { type: [skillGapItemSchema], default: [] },
        missingSkills: { type: [skillGapItemSchema], default: [] },
        suggestions: { type: [skillGapSuggestionSchema], default: [] },
        analyzedAt: { type: Date, default: null },
    },
    { _id: false }
);

const personalizedQuestionSchema = new mongoose.Schema(
    {
        question: { type: String, required: true },
        answer: { type: String, default: "" },
        category: {
            type: String,
            enum: ["technical", "project_experience", "skill_gap", "hr_behavioral"],
            default: "technical",
        },
        difficulty: {
            type: String,
            enum: ["beginner", "intermediate", "advanced"],
            default: "intermediate",
        },
        focusTag: { type: String, default: "" },
        rationale: { type: String, default: "" },
    },
    { _id: false }
);

const personalizedPrepSchema = new mongoose.Schema(
    {
        targetRole: { type: String, default: "" },
        experienceLevel: { type: String, default: "" },
        summary: { type: String, default: "" },
        questions: { type: [personalizedQuestionSchema], default: [] },
        generatedAt: { type: Date, default: null },
    },
    { _id: false }
);

const resumeSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
        originalFilename: { type: String, required: true, trim: true },
        mimeType: {
            type: String,
            enum: [
                "application/pdf",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ],
            required: true,
        },
        fileSize: { type: Number, required: true },
        // Never exposed in API responses or default queries.
        storageKey: { type: String, required: true, select: false },
        rawText: { type: String, default: "", select: false },
        textLength: { type: Number, default: 0 },
        parsedData: { type: parsedDataSchema, default: () => ({}) },
        jobPreference: { type: jobPreferenceSchema, default: () => ({}) },
        skillGapAnalysis: { type: skillGapAnalysisSchema, default: () => ({}) },
        personalizedPrep: { type: personalizedPrepSchema, default: () => ({}) },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Resume", resumeSchema);
