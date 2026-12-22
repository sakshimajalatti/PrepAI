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
import { useTranslation } from '../../i18n/useTranslation';
import { useDynamicTranslation } from '../../i18n/useDynamicTranslation';
import TranslationStatusBanner from '../../components/ui/TranslationStatusBanner';

const ratingColor = (rating) => {
    const n = Number(rating);
    if (n >= 8) return 'bg-emerald-50 text-emerald-700';
    if (n >= 5) return 'bg-amber-50 text-amber-700';
    return 'bg-rose-50 text-rose-700';
};

const MockInterview = () => {
    const { t } = useTranslation();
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
    useDocumentTitle(interviewData?.role ? t('interview.pageTitleRole', { role: interviewData.role }) : t('interview.pageTitle'));

    const mediaRecorderRef = useRef(null);
    const mediaStreamRef = useRef(null);
    const chunksRef = useRef([]);
    const activeAudioRef = useRef(null);
    const bodyLanguageRef = useRef(null);

    const questions = useMemo(() => interviewData?.questions || [], [interviewData?.questions]);
    const currentQuestion = questions[currentQuestionIndex] || '';

    // Translate AI-generated feedback & question display text into the selected website language.
    // Note: original `questions` and candidate's spoken `userAnswer` are NEVER modified.
    const feedbackTranslatableTexts = useMemo(() => {
        if (!feedback) return [];
        const items = [];
        if (feedback.overallFeedback) items.push(feedback.overallFeedback);
        if (Array.isArray(feedback.strengths)) items.push(...feedback.strengths);
        if (Array.isArray(feedback.improvements)) items.push(...feedback.improvements);
        if (Array.isArray(feedback.perQuestionFeedback)) {
            feedback.perQuestionFeedback.forEach((pq) => {
                if (pq?.question) items.push(pq.question);
                if (pq?.feedback) items.push(pq.feedback);
                if (pq?.idealAnswer) items.push(pq.idealAnswer);
            });
        }
        return items;
    }, [feedback]);

    const {
        tr: trFeedback,
        isTranslating: isTranslatingFeedback,
        translationError: feedbackTranslationError,
        retry: retryFeedbackTranslation,
    } = useDynamicTranslation(feedbackTranslatableTexts);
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
                    ? t('interview.notFound')
                    : t('interview.loadError')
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
        if (!isSpeaking && !silent) setErrorMsg(t('interview.voiceUnavailable'));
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
            setErrorMsg(t('interview.micDenied'));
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
                setErrorMsg(t('interview.transcribeEmpty'));
                return;
            }
            persistAnswer(currentQuestionIndex, transcript);
        } catch (error) {
            console.error('STT error:', error);
            setErrorMsg(error?.response?.data?.message || t('interview.transcribeError'));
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
            setErrorMsg(error?.response?.data?.message || t('interview.feedbackError'));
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
            setStudyErrorMsg(error?.response?.data?.message || t('interview.studyError'));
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
                    <PageLoader label={t('interview.loading')} />
                ) : !interviewData ? (
                    <EmptyState icon={AlertCircle} title={t('interview.unavailable')} description={errorMsg || t('interview.notFound')} />
                ) : (
                    <>
                        {/* Open Header */}
                        <motion.header
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="border-b border-slate-200/70 pb-6"
                        >
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#82779F]">
                                        {interviewData.source === 'resume' ? t('interview.resumeLabel') : t('interview.label')}
                                    </p>
                                    <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#454451] sm:text-4xl">{interviewData.role}</h1>
                                    <p className="mt-1.5 text-sm text-[#777482] sm:text-base">{interviewData.topicsToFocus}</p>
                                </div>
                                <span className={`badge self-start px-3 py-1 text-xs font-semibold ${feedback ? 'bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/20' : 'bg-amber-500/10 text-amber-700 ring-1 ring-amber-500/20'}`}>
                                    {feedback ? t('interview.completed') : t('interview.questionOf', { current: currentQuestionIndex + 1, total: questions.length })}
                                </span>
                            </div>

                            {/* Step indicator: one bar per question, filled when answered */}
                            {!feedback && (
                                <div className="mt-6 flex items-center gap-2" aria-label={t('interview.answeredAria', { answered: answeredCount, total: questions.length })}>
                                    {questions.map((_, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => !isRecording && setCurrentQuestionIndex(i)}
                                            disabled={isRecording}
                                            aria-label={answers[i] ? t('interview.goToQuestionAnsweredAria', { num: i + 1 }) : t('interview.goToQuestionAria', { num: i + 1 })}
                                            className={`h-1.5 flex-1 rounded-full transition-all duration-200 ${
                                                i === currentQuestionIndex ? 'bg-[#62577F]' : answers[i] ? 'bg-[#B9ADD6]' : 'bg-[#E5E0EF] hover:bg-[#C9BEDF]'
                                            }`}
                                        />
                                    ))}
                                </div>
                            )}
                        </motion.header>

                        {!feedback && (
                            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-7 space-y-6">
                                <BodyLanguageMonitor
                                    ref={bodyLanguageRef}
                                    workflowContext={interviewData.source === 'resume' ? 'resume_interview' : 'mock_interview'}
                                />

                                <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                                    {/* Interviewer */}
                                    <div className="glass-panel flex flex-col p-6 sm:p-7 lg:col-span-3">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#454451] to-[#62577F] text-white shadow-[0_6px_16px_-6px_rgba(98,87,127,0.5)]">
                                                    {isPlayingAudio && <span className="absolute inset-0 animate-ping rounded-full bg-[#B9ADD6]/50" />}
                                                    <Bot className="relative h-5 w-5" aria-hidden="true" />
                                                </span>
                                                <div>
                                                    <p className="text-sm font-semibold text-slate-900">{t('interview.aiInterviewer')}</p>
                                                    <p className="text-xs text-slate-500">{isPlayingAudio ? t('interview.speaking') : t('interview.waitingAnswer')}</p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => playQuestionAudio(currentQuestion)}
                                                disabled={isPlayingAudio || isRecording}
                                                className="btn-ghost px-3 py-1.5 text-xs"
                                            >
                                                <Volume2 className="h-4 w-4" aria-hidden="true" /> {isPlayingAudio ? t('interview.playing') : t('interview.replay')}
                                            </button>
                                        </div>

                                        <div className="mt-6 flex-1 border-t border-slate-200/60 pt-5">
                                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">
                                                {t('interview.questionHeading', { num: currentQuestionIndex + 1 })}
                                            </p>
                                            <p className="mt-2.5 text-xl font-medium leading-relaxed text-slate-900">{currentQuestion}</p>
                                        </div>
                                    </div>

                                    {/* Candidate */}
                                    <div className="glass-panel flex flex-col p-6 sm:p-7 lg:col-span-2">
                                        <div className="flex items-center justify-between">
                                            <p className="text-sm font-semibold text-slate-900">{t('interview.yourAnswer')}</p>
                                            <span className={`badge ${isRecording ? 'bg-rose-500/10 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                                                {isRecording && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-600" />}
                                                {isRecording ? t('interview.recording') : t('interview.micOff')}
                                            </span>
                                        </div>

                                        <div className="mt-4 min-h-[140px] flex-1 border-t border-slate-200/60 pt-4 text-sm leading-relaxed text-slate-700">
                                            {isTranscribing ? (
                                                <span className="flex items-center gap-2 text-slate-500"><Spinner /> {t('interview.transcribing')}</span>
                                            ) : (
                                                answers[currentQuestionIndex] || (
                                                    <span className="text-slate-400">{t('interview.answerPlaceholder')}</span>
                                                )
                                            )}
                                        </div>

                                        <div className="mt-5">
                                            {!isRecording ? (
                                                <button type="button" onClick={startRecording} disabled={isTranscribing} className="btn-primary w-full">
                                                    <Mic className="h-4 w-4" aria-hidden="true" />
                                                    {answers[currentQuestionIndex] ? t('interview.recordAgain') : t('interview.recordAnswer')}
                                                </button>
                                            ) : (
                                                <button type="button" onClick={stopRecording} className="btn-danger w-full">
                                                    <Square className="h-4 w-4" aria-hidden="true" /> {t('interview.stopRecording')}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Navigation */}
                                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-5">
                                    <button type="button" onClick={handlePrev} disabled={currentQuestionIndex === 0 || isRecording} className="btn-secondary">
                                        <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {t('common.previous')}
                                    </button>
                                    <span className="text-sm font-medium text-slate-500">{t('interview.answeredAria', { answered: answeredCount, total: questions.length })}</span>
                                    {isLast ? (
                                        <button type="button" onClick={submitInterview} disabled={isSubmitting || isRecording || isTranscribing} className="btn-primary">
                                            {isSubmitting ? <><Spinner /> {t('interview.generatingFeedback')}</> : <><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {t('interview.finishInterview')}</>}
                                        </button>
                                    ) : (
                                        <button type="button" onClick={handleNext} disabled={isRecording} className="btn-secondary">
                                            {t('common.next')} <ChevronRight className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            </motion.div>
                        )}

                        {errorMsg && (
                            <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm font-medium text-rose-700">
                                {errorMsg}
                            </p>
                        )}

                        {/* Flagship Open Feedback Layout */}
                        <AnimatePresence>
                            {feedback && (
                                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mt-8 space-y-10">
                                    <TranslationStatusBanner
                                        isTranslating={isTranslatingFeedback}
                                        error={feedbackTranslationError}
                                        onRetry={retryFeedbackTranslation}
                                    />

                                    {/* Prominent Score Hero */}
                                    <section className="relative overflow-hidden rounded-3xl border border-[#E5E0EF] bg-gradient-to-br from-white/85 via-[#F4F1FA]/80 to-[#EAE5F4]/70 p-6 backdrop-blur-xl shadow-[0_18px_48px_-24px_rgba(98,87,127,0.28)] sm:p-9">
                                        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#C9BDE3]/30 blur-3xl" aria-hidden="true" />
                                        <div className="pointer-events-none absolute -bottom-16 left-10 h-44 w-44 rounded-full bg-[#B9ADD6]/25 blur-3xl" aria-hidden="true" />

                                        <div className="relative flex flex-col items-start gap-7 sm:flex-row sm:items-center">
                                            {/* Soft lavender-plum score ring */}
                                            <div
                                                className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full p-[6px] shadow-[0_10px_30px_-10px_rgba(98,87,127,0.4)]"
                                                style={{
                                                    background: `conic-gradient(#62577F 0deg, #82779F ${Math.max(0, Math.min(10, Number(feedback.overallRating) || 0)) * 36}deg, rgba(229,224,239,0.85) 0deg)`,
                                                }}
                                            >
                                                <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white/95 backdrop-blur-sm">
                                                    <span className="text-4xl font-bold tracking-tight text-gradient tabular-nums">
                                                        {feedback.overallRating ?? '–'}
                                                    </span>
                                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                                        {t('interview.outOfTen')}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                                                    {t('interview.feedbackHeading')}
                                                </h2>
                                                <p className="mt-2.5 max-w-3xl text-sm leading-7 text-slate-600 sm:text-base">
                                                    {feedback.overallFeedback ? trFeedback(feedback.overallFeedback) : t('interview.noSummary')}
                                                </p>
                                            </div>
                                        </div>
                                    </section>

                                    {/* Balanced Two-Column Open Strengths & Improvements */}
                                    {((Array.isArray(feedback.strengths) && feedback.strengths.length > 0) ||
                                        (Array.isArray(feedback.improvements) && feedback.improvements.length > 0)) && (
                                        <section className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12">
                                            {Array.isArray(feedback.strengths) && feedback.strengths.length > 0 && (
                                                <div className="border-t-2 border-emerald-400/80 pt-5">
                                                    <h3 className="flex items-center gap-2.5 text-base font-bold text-slate-900">
                                                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                                                            <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                                                        </span>
                                                        {t('interview.strengths')}
                                                    </h3>
                                                    <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-700">
                                                        {feedback.strengths.map((item, idx) => (
                                                            <li key={`s-${idx}`} className="flex gap-3">
                                                                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                                                                <span>{trFeedback(item)}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}

                                            {Array.isArray(feedback.improvements) && feedback.improvements.length > 0 && (
                                                <div className="border-t-2 border-amber-400/80 pt-5">
                                                    <h3 className="flex items-center gap-2.5 text-base font-bold text-slate-900">
                                                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                                                            <Lightbulb className="h-4 w-4" aria-hidden="true" />
                                                        </span>
                                                        {t('interview.toImprove')}
                                                    </h3>
                                                    <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-700">
                                                        {feedback.improvements.map((item, idx) => (
                                                            <li key={`i-${idx}`} className="flex gap-3">
                                                                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                                                                <span>{trFeedback(item)}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </section>
                                    )}

                                    <BodyLanguageReport
                                        feedback={feedback}
                                        bodyLanguageSummary={bodyLanguageSummary}
                                    />

                                    {/* Hairline-Divided Question-by-Question Review */}
                                    {Array.isArray(feedback.perQuestionFeedback) && feedback.perQuestionFeedback.length > 0 && (
                                        <section className="border-t border-slate-200/70 pt-8">
                                            <h2 className="text-xl font-bold tracking-tight text-slate-900">{t('interview.questionByQuestion')}</h2>
                                            <div className="mt-6 divide-y divide-slate-200/70">
                                                {feedback.perQuestionFeedback.map((item, idx) => (
                                                    <article key={`qf-${idx}`} className="py-7 first:pt-0">
                                                        <div className="flex items-start justify-between gap-4">
                                                            <h3 className="flex gap-3 text-base font-semibold leading-relaxed text-slate-900">
                                                                <span className="shrink-0 font-bold text-[#82779F] tabular-nums">
                                                                    {String(idx + 1).padStart(2, '0')}
                                                                </span>
                                                                <span>{trFeedback(item.question)}</span>
                                                            </h3>
                                                            <span className={`badge shrink-0 px-2.5 py-1 text-xs font-semibold tabular-nums ${ratingColor(item.rating)}`}>
                                                                {item.rating ?? '–'} / 10
                                                            </span>
                                                        </div>

                                                        <div className="mt-5 grid grid-cols-1 gap-5 pl-0 sm:pl-8 md:grid-cols-2">
                                                            <div>
                                                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('interview.yourAnswer')}</p>
                                                                <p className="mt-1.5 text-sm leading-6 text-slate-700">{item.userAnswer || t('interview.noAnswerProvided')}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t('interview.feedbackLabel')}</p>
                                                                <p className="mt-1.5 text-sm leading-6 text-slate-700">{item.feedback ? trFeedback(item.feedback) : t('interview.noFeedbackProvided')}</p>
                                                            </div>
                                                        </div>

                                                        <div className="mt-5 border-l-2 border-emerald-400 bg-emerald-500/[0.04] py-2.5 pl-4 pr-3 sm:ml-8">
                                                            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">{t('interview.idealAnswer')}</p>
                                                            <p className="mt-1 text-sm leading-6 text-slate-700">{item.idealAnswer ? trFeedback(item.idealAnswer) : t('interview.notAvailable')}</p>
                                                        </div>
                                                    </article>
                                                ))}
                                            </div>
                                        </section>
                                    )}

                                    <StudyMaterialSection
                                        studyMaterial={studyMaterial}
                                        isLoading={isStudyLoading}
                                        errorMsg={studyErrorMsg}
                                        onGenerate={handleGenerateStudyMaterial}
                                        description={t('interview.studyDesc')}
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
