export const API_PATHS = {
    AUTH:{
        REGISTER : "/api/v1/auth/register",
        LOGIN:"/api/v1/auth/login",
        GET_PROFILE:"/api/v1/auth/profile",
        REFRESH: "/api/v1/auth/refresh",
        LOGOUT: "/api/v1/auth/logout",
    },

    IMAGE:{
        UPLOAD_IMAGE: "/api/v1/auth/upload-image",
    },

    AI:{
        GENERATE_QUESTION : "/api/v1/ai/generate-questions",
        GENERATE_EXPLANATION : "/api/v1/ai/generate-explanation",
        GENERATE_MOCK_TEST: "/api/v1/ai/generate-mock-test",
        GENERATE_MOCK_INTERVIEW_QUESTIONS: "/api/v1/ai/generate-mock-interview-questions",
        GENERATE_MOCK_INTERVIEW_FEEDBACK: "/api/v1/ai/generate-mock-interview-feedback",
        GENERATE_STUDY_MATERIAL: "/api/v1/ai/generate-study-material",
        TRANSLATE_BATCH: "/api/v1/ai/translate-batch",
    },

    SESSION:{
        CREATE : "/api/v1/sessions/create",
        GET_ALL:"/api/v1/sessions/my-sessions",
        GET_ONE:(id)=>`/api/v1/sessions/${id}`,
        DELETE: '/api/v1/sessions',
    },

    QUESTION:{
        ADD_TO_SESSION : "/api/v1/questions/add",
        PIN:(id)=>`/api/v1/questions/${id}/pin`,
        UPDATE_NOTE : (id)=>`/api/v1/questions/${id}/note`,
    },

    MOCK_TEST: {
        CREATE: "/api/v1/mock-tests/create",
        GET_ALL: "/api/v1/mock-tests/my-tests",
        GET_ONE: (id) => `/api/v1/mock-tests/${id}`,
        DELETE: "/api/v1/mock-tests",
    },

    MOCK_INTERVIEW: {
        CREATE: "/api/v1/mock-interviews/create",
        GET_ALL: "/api/v1/mock-interviews/my-interviews",
        GET_ONE: (id) => `/api/v1/mock-interviews/${id}`,
        DELETE: "/api/v1/mock-interviews",
    },

    SARVAM: {
        TTS: "/api/v1/sarvam/tts",
        STT: "/api/v1/sarvam/stt",
    },

    BODY_LANGUAGE: {
        HEALTH: "/api/v1/body-language/health",
        CREATE_SESSION: "/api/v1/body-language/sessions",
        CALIBRATE: (id) => `/api/v1/body-language/sessions/${encodeURIComponent(id)}/calibrate`,
        ANALYZE_FRAME: (id) => `/api/v1/body-language/sessions/${encodeURIComponent(id)}/analyze-frame`,
        SUMMARY: (id) => `/api/v1/body-language/sessions/${encodeURIComponent(id)}/summary`,
        CLOSE: (id) => `/api/v1/body-language/sessions/${encodeURIComponent(id)}`,
    },

    RESUME: {
        ME: "/api/v1/resumes/me",
        UPLOAD: "/api/v1/resumes/upload",
        FILE: "/api/v1/resumes/file",
        PREVIEW_TEXT: "/api/v1/resumes/preview-text",
        RECOMMEND_SKILLS: "/api/v1/resumes/recommend-skills",
        JOB_PREFERENCE: "/api/v1/resumes/job-preference",
        ANALYZE_SKILL_GAP: "/api/v1/resumes/analyze-skill-gap",
        GENERATE_PREP: "/api/v1/resumes/generate-prep",
        START_INTERVIEW: "/api/v1/resumes/start-interview",
    }
};