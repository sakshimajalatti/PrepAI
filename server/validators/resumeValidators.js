const { z, requiredText, optionalText } = require("./common");

const skillNameSchema = z
    .string({ error: "Skill name is required" })
    .trim()
    .min(1, "Skill name cannot be empty")
    .max(80, "Skill name must be at most 80 characters");

const recommendSkillsSchema = z.object({
    role: requiredText("Job role", 120),
    experienceLevel: optionalText("Experience level", 60),
});

const updateJobPreferenceSchema = z.object({
    role: optionalText("Job role", 120),
    experienceLevel: optionalText("Experience level", 60),
    selectedSkills: z
        .array(skillNameSchema, { error: "selectedSkills must be an array" })
        .max(60, "You can select at most 60 skills"),
});

const skillGapSchema = z.object({
    role: optionalText("Job role", 120),
    selectedSkills: z.array(skillNameSchema).max(60, "You can analyze at most 60 skills").optional(),
});

const personalizedQuestionsSchema = z.object({
    role: optionalText("Job role", 120),
    experienceLevel: optionalText("Experience level", 60),
    difficulties: z
        .array(z.enum(["beginner", "intermediate", "advanced"]))
        .min(1, "Select at least one difficulty level")
        .max(3)
        .optional()
        .default(["beginner", "intermediate", "advanced"]),
    categories: z
        .array(z.enum(["technical", "project_experience", "skill_gap", "hr_behavioral"]))
        .min(1, "Select at least one question category")
        .max(4)
        .optional()
        .default(["technical", "project_experience", "skill_gap", "hr_behavioral"]),
    questionsPerCategory: z.coerce
        .number({ error: "questionsPerCategory must be a number" })
        .int()
        .min(1, "At least 1 question per category")
        .max(5, "At most 5 questions per category")
        .optional()
        .default(3),
});

module.exports = {
    recommendSkillsSchema,
    updateJobPreferenceSchema,
    skillGapSchema,
    personalizedQuestionsSchema,
};
