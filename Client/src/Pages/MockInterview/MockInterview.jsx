import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Bot, CheckCircle2, ChevronLeft, ChevronRight, Lightbulb, Mic, Square, ThumbsUp, Volume2 } from 'lucide-react';
import DashboardLayout from '../../components/Layouts/DashboardLayout';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import StudyMaterialSection from '../../components/StudyMaterial/StudyMaterialSection';
import BodyLanguageMonitor from '../../components/BodyLanguage/BodyLanguageMonitor';
import BodyLanguageReport from '../../components/BodyLanguage/BodyLanguageReport';
import BackLink from '../../components/ui/BackLink';
import EmptyState from '../../components/ui/EmptyState';
import Spinner, { PageLoader } from '../../components/ui/Spinner';
import useDocumentTitle from '../../hooks/useDocumentTitle';

const ratingColor = (rating) => {
    const n = Number(rating);
    if (n >= 8) return 'bg-emerald-50 text-emerald-700';
    if (n >= 5) return 'bg-amber-50 text-amber-700';
    return 'bg-rose-50 text-rose-700';
};

const MockInterview = () => {
    const { interviewId } = useParams();
    const [interviewData, setInterviewData] = useState(null);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [answers, setAnswers] = useState({});
    const [isRecording, setIsRecording] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [isPlayingAudio, setIsPlayingAudio] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [feedback, setFeedback] = useState(null);
    const [bodyLanguageSummary, setBodyLanguageSummary] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [studyMaterial, setStudyMaterial] = useState(null);
    const [isStudyLoading, setIsStudyLoading] = useState(false);
    const [studyErrorMsg, setStudyErrorMsg] = useState('');
    useDocumentTitle(interviewData?.role ? `${interviewData.role} · AI interview` : 'AI interview');

    const mediaRecorderRef = useRef(null);
    const mediaStreamRef = useRef(null);
    const chunksRef = useRef([]);
    const activeAudioRef = useRef(null);
    const bodyLanguageRef = useRef(null);

    const questions = interviewData?.questions || [];
    const currentQuestion = questions[currentQuestionIndex] || '';
    const localStorageKey = useMemo(() => `mockInterviewAnswers_${interviewId}`, [interviewId]);
    const answeredCount = questions.filter((_, i) => answers[i]).length;

    const fetchInterview = async () => {
        try {
            const response = await axiosInstance.get(API_PATHS.MOCK_INTERVIEW.GET_ONE(interviewId));
            const session = response.data?.mockInterview || null;
            setInterviewData(session);
            if (session?.feedback) setFeedback(session.feedback);
            if (session?.bodyLanguageSummary) setBodyLanguageSummary(session.bodyLanguageSummary);
            if (session?.studyMaterial) setStudyMaterial(session.studyMaterial);

            // Answers are kept in localStorage until the interview is submitted, so a
            // page refresh in the middle of an interview doesn't lose them.
            const storedAnswers = localStorage.getItem(`mockInterviewAnswers_${interviewId}`);
            if (storedAnswers) setAnswers(JSON.parse(storedAnswers));
        } catch (error) {
            console.error('Error loading interview:', error);
            setErrorMsg(
                error.response?.status === 404
                    ? "This interview doesn't exist or was deleted."
                    : 'Failed to load the interview.'
            );
        } finally {
            setIsLoading(false);
        }
    };

    const persistAnswer = (questionIndex, text) => {
        setAnswers((prev) => {
            const updated = { ...prev, [questionIndex]: text };
            localStorage.setItem(localStorageKey, JSON.stringify(updated));
            return updated;
        });
    };

    const stopActiveAudio = () => {
        if (activeAudioRef.current) {
            activeAudioRef.current.pause();
            activeAudioRef.current.currentTime = 0;
            activeAudioRef.current = null;
        }
        // Also stop the browser's text-to-speech; otherwise it keeps talking
        // after the user leaves the page.
        window.speechSynthesis?.cancel();
        setIsPlayingAudio(false);
    };

    const speakWithBrowserVoice = (text) => {
        if (!text || !window?.speechSynthesis) return false;
        try {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 0.95;
            utterance.pitch = 1;
            utterance.lang = 'en-IN';
            utterance.onend = () => setIsPlayingAudio(false);
            utterance.onerror = () => setIsPlayingAudio(false);
            setIsPlayingAudio(true);
            window.speechSynthesis.speak(utterance);
            return true;
        } catch {
            return false;
        }
    };

    const playQuestionAudio = async (text, silent = false) => {
        if (!text) return;
        setErrorMsg('');
        stopActiveAudio();
        const isSpeaking = speakWithBrowserVoice(text);
        if (!isSpeaking && !silent) setErrorMsg('Browser voice is unavailable in this environment.');
    };

    const startRecording = async () => {
        try {
            setErrorMsg('');
            stopActiveAudio(); // don't record the interviewer's voice
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;
            const recorder = new MediaRecorder(stream);

            chunksRef.current = [];
            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) chunksRef.current.push(event.data);
            };
            recorder.onstop = async () => {
                const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
                stream.getTracks().forEach((track) => track.stop());
                mediaStreamRef.current = null;
                await transcribeAudio(audioBlob);
            };

            mediaRecorderRef.current = recorder;
            recorder.start();
            setIsRecording(true);
        } catch (error) {
            console.error('Recording error:', error);
            setErrorMsg('Microphone permission denied or unavailable. Allow microphone access in your browser and try again.');
        }
    };

    const stopRecording = () => {
        if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;
        mediaRecorderRef.current.stop();
        setIsRecording(false);
    };

    const transcribeAudio = async (audioBlob) => {
        try {
            setIsTranscribing(true);
            const formData = new FormData();
            formData.append('audio', audioBlob, `interview-answer-${currentQuestionIndex + 1}.webm`);
            const response = await axiosInstance.post(API_PATHS.SARVAM.STT, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            const transcript = response.data?.transcript || '';
            if (!transcript) {
                setErrorMsg('Could not transcribe your answer. Please record again.');
                return;
            }
            persistAnswer(currentQuestionIndex, transcript);
        } catch (error) {
            console.error('STT error:', error);
            setErrorMsg(error?.response?.data?.message || 'Speech transcription failed.');
        } finally {
            setIsTranscribing(false);
        }
    };

    const handleNext = () => currentQuestionIndex < questions.length - 1 && setCurrentQuestionIndex((prev) => prev + 1);
    const handlePrev = () => currentQuestionIndex > 0 && setCurrentQuestionIndex((prev) => prev - 1);

    const submitInterview = async () => {
        try {
            setIsSubmitting(true);
            setErrorMsg('');
            stopActiveAudio();
            const collectedSummary = bodyLanguageRef.current?.isActive()
                ? await bodyLanguageRef.current.stopAndCollectSummary()
                : null;
            const qaPairs = questions.map((question, index) => ({ question, userAnswer: answers[index] || '' }));
            const response = await axiosInstance.post(API_PATHS.AI.GENERATE_MOCK_INTERVIEW_FEEDBACK, {
                interviewId,
                qaPairs,
                ...(collectedSummary ? { bodyLanguageSummary: collectedSummary } : {}),
            });
            setFeedback(response.data?.feedback || null);
            if (response.data?.bodyLanguageSummary || collectedSummary) {
                setBodyLanguageSummary(response.data?.bodyLanguageSummary || collectedSummary);
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (error) {
            console.error('Feedback error:', error);
            setErrorMsg(error?.response?.data?.message || 'Failed to generate interview feedback.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleGenerateStudyMaterial = async () => {
        try {
            setIsStudyLoading(true);
            setStudyErrorMsg('');
            const response = await axiosInstance.post(API_PATHS.AI.GENERATE_STUDY_MATERIAL, {
                sourceType: 'mock-interview',
                sourceId: interviewId,
            });
            setStudyMaterial(response.data?.studyMaterial || null);
        } catch (error) {
            console.error('Study material error:', error);
            setStudyErrorMsg(error?.response?.data?.message || 'Failed to generate study material. Please try again.');
        } finally {
            setIsStudyLoading(false);
        }
    };

    useEffect(() => {
        if (interviewId) fetchInterview();
        // Re-fetch only when the interview id in the URL changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [interviewId]);

    // Read each new question aloud automatically.
    useEffect(() => {
        if (!currentQuestion || feedback) return;
        playQuestionAudio(currentQuestion, true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentQuestionIndex, currentQuestion, feedback]);

    // Leaving the page: stop the voice and release the microphone.
    useEffect(
        () => () => {
            stopActiveAudio();
            mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        },
        []
    );

    const isLast = currentQuestionIndex === questions.length - 1;

    return (
        <DashboardLayout>
            <div className="page max-w-5xl">
                <BackLink />

                {isLoading ? (
                    <PageLoader label="Loading interview..." />
                ) : !interviewData ? (
                    <EmptyState icon={AlertCircle} title="Interview unavailable" description={errorMsg || 'Interview not found.'} />
                ) : (
                    <>
                        {/* Header */}
                        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card p-6 sm:p-8">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
                                        {interviewData.source === 'resume' ? 'Resume-based AI interview' : 'AI mock interview'}
                                    </p>
                                    <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{interviewData.role}</h1>
                                    <p className="mt-1 text-slate-600">{interviewData.topicsToFocus}</p>
                                </div>
                                <span className={`badge self-start ${feedback ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                    {feedback ? 'Completed' : `Question ${currentQuestionIndex + 1} of ${questions.length}`}
                                </span>
                            </div>

                            {/* Step indicator: one dot per question, filled when answered */}
                            {!feedback && (
                                <div className="mt-6 flex items-center gap-2" aria-label={`${answeredCount} of ${questions.length} answered`}>
                                    {questions.map((_, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => !isRecording && setCurrentQuestionIndex(i)}
                                            disabled={isRecording}
                                            aria-label={`Go to question ${i + 1}${answers[i] ? ' (answered)' : ''}`}
                                            className={`h-2 flex-1 rounded-full transition-colors ${
                                                i === currentQuestionIndex ? 'bg-brand-600' : answers[i] ? 'bg-brand-300' : 'bg-slate-200 hover:bg-slate-300'
                                            }`}
                                        />
                                    ))}
                                </div>
                            )}
                        </motion.div>

                        {!feedback && (
                            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-5">
                                <BodyLanguageMonitor
                                    ref={bodyLanguageRef}
                                    workflowContext={interviewData.source === 'resume' ? 'resume_interview' : 'mock_interview'}
                                />

                                <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
                                    {/* Interviewer */}
                                    <div className="card flex flex-col p-6 lg:col-span-3">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-slate-900 text-white">
                                                    {isPlayingAudio && <span className="absolute inset-0 animate-ping rounded-full bg-brand-400/40" />}
                                                    <Bot className="relative h-5 w-5" aria-hidden="true" />
                                                </span>
                                                <div>
                                                    <p className="text-sm font-semibold text-slate-900">AI interviewer</p>
                                                    <p className="text-xs text-slate-500">{isPlayingAudio ? 'Speaking...' : 'Waiting for your answer'}</p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => playQuestionAudio(currentQuestion)}
                                                disabled={isPlayingAudio || isRecording}
                                                className="btn-ghost px-3 py-1.5 text-xs"
                                            >
                                                <Volume2 className="h-4 w-4" aria-hidden="true" /> {isPlayingAudio ? 'Playing' : 'Replay'}
                                            </button>
                                        </div>

                                        <div className="mt-6 flex-1 rounded-xl bg-slate-50 p-5">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                Question {currentQuestionIndex + 1}
                                            </p>
                                            <p className="mt-2 text-lg font-medium leading-relaxed text-slate-900">{currentQuestion}</p>
                                        </div>
                                    </div>

                                    {/* Candidate */}
                                    <div className="card flex flex-col p-6 lg:col-span-2">
                                        <div className="flex items-center justify-between">
                                            <p className="text-sm font-semibold text-slate-900">Your answer</p>
                                            <span className={`badge ${isRecording ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                                                {isRecording && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-600" />}
                                                {isRecording ? 'Recording' : 'Mic off'}
                                            </span>
                                        </div>

                                        <div className="mt-4 min-h-[140px] flex-1 rounded-xl border border-slate-200 p-4 text-sm leading-relaxed text-slate-700">
                                            {isTranscribing ? (
                                                <span className="flex items-center gap-2 text-slate-500"><Spinner /> Transcribing your answer...</span>
                                            ) : (
                                                answers[currentQuestionIndex] || (
                                                    <span className="text-slate-400">Press "Record answer", speak, then press "Stop". Your words will appear here.</span>
                                                )
                                            )}
                                        </div>

                                        <div className="mt-4">
                                            {!isRecording ? (
                                                <button type="button" onClick={startRecording} disabled={isTranscribing} className="btn-primary w-full">
                                                    <Mic className="h-4 w-4" aria-hidden="true" />
                                                    {answers[currentQuestionIndex] ? 'Record again' : 'Record answer'}
                                                </button>
                                            ) : (
                                                <button type="button" onClick={stopRecording} className="btn-danger w-full">
                                                    <Square className="h-4 w-4" aria-hidden="true" /> Stop recording
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Navigation */}
                                <div className="card mt-5 flex flex-wrap items-center justify-between gap-3 p-4">
                                    <button type="button" onClick={handlePrev} disabled={currentQuestionIndex === 0 || isRecording} className="btn-secondary">
                                        <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
                                    </button>
                                    <span className="text-sm text-slate-500">{answeredCount} of {questions.length} answered</span>
                                    {isLast ? (
                                        <button type="button" onClick={submitInterview} disabled={isSubmitting || isRecording || isTranscribing} className="btn-primary">
                                            {isSubmitting ? <><Spinner /> Generating feedback...</> : <><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Finish interview</>}
                                        </button>
                                    ) : (
                                        <button type="button" onClick={handleNext} disabled={isRecording} className="btn-secondary">
                                            Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            </motion.div>
                        )}

                        {errorMsg && (
                            <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                                {errorMsg}
                            </p>
                        )}

                        {/* Feedback */}
                        <AnimatePresence>
                            {feedback && (
                                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-5">
                                    <div className="card p-6 sm:p-8">
                                        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                                            <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-full border-8 border-brand-100 bg-white">
                                                <span className="text-3xl font-bold text-slate-900">{feedback.overallRating ?? '–'}</span>
                                                <span className="text-xs text-slate-500">out of 10</span>
                                            </div>
                                            <div>
                                                <h2 className="text-lg font-semibold text-slate-900">Interview feedback</h2>
                                                <p className="mt-2 leading-relaxed text-slate-600">{feedback.overallFeedback || 'No summary provided.'}</p>
                                            </div>
                                        </div>

                                        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                                            {Array.isArray(feedback.strengths) && feedback.strengths.length > 0 && (
                                                <div className="rounded-xl bg-emerald-50/60 p-4">
                                                    <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                                                        <ThumbsUp className="h-4 w-4" aria-hidden="true" /> Strengths
                                                    </h3>
                                                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                                                        {feedback.strengths.map((item, idx) => <li key={`s-${idx}`}>{item}</li>)}
                                                    </ul>
                                                </div>
                                            )}
                                            {Array.isArray(feedback.improvements) && feedback.improvements.length > 0 && (
                                                <div className="rounded-xl bg-amber-50/60 p-4">
                                                    <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                                                        <Lightbulb className="h-4 w-4" aria-hidden="true" /> To improve
                                                    </h3>
                                                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                                                        {feedback.improvements.map((item, idx) => <li key={`i-${idx}`}>{item}</li>)}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <BodyLanguageReport
                                        feedback={feedback}
                                        bodyLanguageSummary={bodyLanguageSummary}
                                    />

                                    {Array.isArray(feedback.perQuestionFeedback) && feedback.perQuestionFeedback.length > 0 && (
                                        <div>
                                            <h2 className="mb-3 text-lg font-semibold text-slate-900">Question by question</h2>
                                            <div className="space-y-4">
                                                {feedback.perQuestionFeedback.map((item, idx) => (
                                                    <div key={`qf-${idx}`} className="card p-5 sm:p-6">
                                                        <div className="flex items-start justify-between gap-3">
                                                            <p className="font-semibold leading-relaxed text-slate-900">
                                                                <span className="mr-2 text-slate-400">{idx + 1}.</span>{item.question}
                                                            </p>
                                                            <span className={`badge shrink-0 ${ratingColor(item.rating)}`}>{item.rating ?? '–'} / 10</span>
                                                        </div>
                                                        <dl className="mt-4 space-y-3 text-sm">
                                                            <div>
                                                                <dt className="font-medium text-slate-500">Your answer</dt>
                                                                <dd className="mt-0.5 text-slate-700">{item.userAnswer || 'No answer provided.'}</dd>
                                                            </div>
                                                            <div>
                                                                <dt className="font-medium text-slate-500">Feedback</dt>
                                                                <dd className="mt-0.5 text-slate-700">{item.feedback || 'No feedback provided.'}</dd>
                                                            </div>
                                                            <div className="rounded-lg bg-emerald-50/60 p-3">
                                                                <dt className="font-medium text-emerald-800">Ideal answer</dt>
                                                                <dd className="mt-0.5 text-slate-700">{item.idealAnswer || 'Not available.'}</dd>
                                                            </div>
                                                        </dl>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <StudyMaterialSection
                                        studyMaterial={studyMaterial}
                                        isLoading={isStudyLoading}
                                        errorMsg={studyErrorMsg}
                                        onGenerate={handleGenerateStudyMaterial}
                                        description="Get YouTube videos, articles and practice links based on your interview feedback."
                                    />
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </>
                )}
            </div>
        </DashboardLayout>
    );
};

export default MockInterview;
