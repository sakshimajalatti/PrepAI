// Soft backgrounds for the initials tile on dashboard cards (cycled by index).
export const CARD_BG = [
  { id: 1, bgcolor: 'linear-gradient(135deg, #e0e7ff 0%, #eef2ff 100%)' },
  { id: 2, bgcolor: 'linear-gradient(135deg, #dcfce7 0%, #f0fdf4 100%)' },
  { id: 3, bgcolor: 'linear-gradient(135deg, #e0f2fe 0%, #f0f9ff 100%)' },
  { id: 4, bgcolor: 'linear-gradient(135deg, #ffedd5 0%, #fff7ed 100%)' },
  { id: 5, bgcolor: 'linear-gradient(135deg, #fae8ff 0%, #fdf4ff 100%)' },
  { id: 6, bgcolor: 'linear-gradient(135deg, #f1f5f9 0%, #f8fafc 100%)' },
  { id: 7, bgcolor: 'linear-gradient(135deg, #fce7f3 0%, #fdf2f8 100%)' },
  { id: 8, bgcolor: 'linear-gradient(135deg, #ccfbf1 0%, #f0fdfa 100%)' },
  { id: 9, bgcolor: 'linear-gradient(135deg, #ede9fe 0%, #f5f3ff 100%)' },
  { id: 10, bgcolor: 'linear-gradient(135deg, #fef9c3 0%, #fefce8 100%)' },
];

// Landing page features. Only things the app really does: every item maps to a feature.
export const APP_FEATURES = [
  {
    id: "qa",
    title: "Role-specific Q&A",
    description: "Enter a role, experience and topics, and get interview questions with model answers written for that exact profile.",
  },
  {
    id: "explain",
    title: "Concept deep-dives",
    description: "Stuck on an answer? One click generates a clear explanation of the underlying concept, with code examples.",
  },
  {
    id: "pin",
    title: "Pin what matters",
    description: "Pin the questions you want to revisit so they stay at the top of the session.",
  },
  {
    id: "mcq",
    title: "MCQ mock tests",
    description: "Generate multiple-choice tests on your topics, get an instant score and an explanation for every answer.",
  },
  {
    id: "voice",
    title: "Voice mock interviews",
    description: "The AI asks questions out loud, you answer by speaking, and you get a rating, strengths and an ideal answer per question.",
  },
  {
    id: "study",
    title: "Personalised study plan",
    description: "After a test or interview, get videos, articles and practice links aimed at the topics you struggled with.",
  },
];
