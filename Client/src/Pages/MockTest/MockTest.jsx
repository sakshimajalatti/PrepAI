import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import moment from 'moment';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, RotateCcw, Trophy, XCircle } from 'lucide-react';
import DashboardLayout from '../../components/Layouts/DashboardLayout';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import StudyMaterialSection from '../../components/StudyMaterial/StudyMaterialSection';
import ConfirmationModal from '../../components/Cards/ConfirmationModal';
import BackLink from '../../components/ui/BackLink';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/Spinner';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { formatYears, useTranslation } from '../../i18n/useTranslation';
import { useDynamicTranslation } from '../../i18n/useDynamicTranslation';
import TranslationStatusBanner from '../../components/ui/TranslationStatusBanner';

/** Grade text + colour for the result card. */
const verdictFor = (percent, t) => {
    if (percent >= 80) return { text: t('mockTest.verdictExcellent'), className: 'text-emerald-700 bg-emerald-50' };
    if (percent >= 60) return { text: t('mockTest.verdictGood'), className: 'text-brand-700 bg-brand-50' };
    if (percent >= 40) return { text: t('mockTest.verdictFair'), className: 'text-amber-700 bg-amber-50' };
    return { text: t('mockTest.verdictKeepGoing'), className: 'text-rose-700 bg-rose-50' };
};

const MockTest = () => {
    const { t } = useTranslation();
    const { testId } = useParams();
    const navigate = useNavigate();
    const [mockTestData, setMockTestData] = useState(null);
    const [answers, setAnswers] = useState({});
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [score, setScore] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [studyMaterial, setStudyMaterial] = useState(null);
    const [isStudyLoading, setIsStudyLoading] = useState(false);
    const [studyErrorMsg, setStudyErrorMsg] = useState('');
    const [confirmSubmit, setConfirmSubmit] = useState(false);
    useDocumentTitle(mockTestData?.role ? t('mockTest.pageTitleRole', { role: mockTestData.role }) : t('mockTest.pageTitle'));

    const totalQuestions = mockTestData?.questions?.length || 0;

    const translatableTexts = useMemo(() => {
        if (!mockTestData) return [];
        const list = [];
        if (mockTestData.note) list.push(mockTestData.note);
        (mockTestData.questions || []).forEach((q) => {
            if (q?.question) list.push(q.question);
            if (Array.isArray(q?.options)) list.push(...q.options);
            if (q?.explanation) list.push(q.explanation);
        });
        return list;
    }, [mockTestData]);

    const { tr, isTranslating, translationError, retry } = useDynamicTranslation(translatableTexts);

    const attemptedCount = useMemo(
        () => Object.values(answers).filter((value) => value !== undefined && value !== null).length,
        [answers]
    );
    const unanswered = totalQuestions - attemptedCount;
    const percent = totalQuestions ? Math.round((score / totalQuestions) * 100) : 0;

    const fetchMockTestById = async () => {
        try {
            const response = await axiosInstance.get(API_PATHS.MOCK_TEST.GET_ONE(testId));
            setMockTestData(response.data?.mockTest || null);
            setStudyMaterial(response.data?.mockTest?.studyMaterial || null);
        } catch (error) {
            console.error('Error fetching mock test:', error);
            setErrorMsg(
                error.response?.status === 404
                    ? t('mockTest.notFound')
                    : t('mockTest.loadError')
            );
        } finally {
            setIsLoading(false);
        }
    };

    const handleOptionSelect = (questionIndex, optionIndex) => {
        if (isSubmitted) return;
        setAnswers((prev) => ({ ...prev, [questionIndex]: optionIndex }));
    };

    // Scoring happens in the browser: the test (with correct answers) is already loaded.
    const handleSubmitTest = () => {
        setConfirmSubmit(false);
        if (!mockTestData?.questions?.length) return;

        let computedScore = 0;
        mockTestData.questions.forEach((question, index) => {
            if (answers[index] === question.correctOptionIndex) computedScore += 1;
        });

        setScore(computedScore);
        setIsSubmitted(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const requestSubmit = () => (unanswered > 0 ? setConfirmSubmit(true) : handleSubmitTest());

    const handleGenerateStudyMaterial = async () => {
        try {
            setIsStudyLoading(true);
            setStudyErrorMsg('');
            const response = await axiosInstance.post(API_PATHS.AI.GENERATE_STUDY_MATERIAL, {
                sourceType: 'mock-test',
                sourceId: testId,
                answers,
            });
            setStudyMaterial(response.data?.studyMaterial || null);
        } catch (error) {
            console.error('Study material error:', error);
            setStudyErrorMsg(error?.response?.data?.message || t('mockTest.studyError'));
        } finally {
            setIsStudyLoading(false);
        }
    };

    const handleRetake = () => {
        setAnswers({});
        setScore(0);
        setIsSubmitted(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    useEffect(() => {
        if (testId) fetchMockTestById();
        // Re-fetch only when the test id in the URL changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [testId]);

    const verdict = verdictFor(percent, t);

    return (
        <DashboardLayout>
            <div className="page max-w-4xl">
                <BackLink />

                {isLoading ? (
                    <PageLoader label={t('mockTest.loading')} />
                ) : !mockTestData ? (
                    <EmptyState icon={AlertCircle} title={t('mockTest.unavailable')} description={errorMsg || t('mockTest.notFound')} />
                ) : (
                    <>
                        {/* Open Header */}
                        <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="border-b border-[#DED8E9] pb-6">
                            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#82779F]">{t('mockTest.label')}</p>
                            <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#454451] sm:text-4xl">{mockTestData.role}</h1>
                            <p className="mt-1.5 text-sm text-[#777482] sm:text-base">{mockTestData.topicsToFocus}</p>
                            {mockTestData.note && <p className="mt-3 max-w-3xl text-sm text-[#777482]">{tr(mockTestData.note)}</p>}
                            <div className="mt-4 flex flex-wrap gap-2">
                                <span className="badge bg-white/80 text-[#62577F] ring-1 ring-[#E5E0EF]">{formatYears(t, mockTestData.experience)}</span>
                                <span className="badge bg-emerald-500/10 text-emerald-700">{t('mockTest.questionsCount', { count: totalQuestions })}</span>
                                <span className="badge bg-white/80 text-[#777482] ring-1 ring-[#E5E0EF]">
                                    {t('common.updated', { date: moment(mockTestData.updatedAt).format('DD MMM YYYY') })}
                                </span>
                            </div>

                            {/* Progress */}
                            {!isSubmitted && (
                                <div className="mt-6">
                                    <div className="mb-1.5 flex justify-between text-xs font-medium text-[#777482]">
                                        <span>{t('mockTest.progress')}</span>
                                        <span className="tabular-nums">{t('mockTest.answeredProgress', { answered: attemptedCount, total: totalQuestions })}</span>
                                    </div>
                                    <div
                                        className="h-1.5 overflow-hidden rounded-full bg-[#E5E0EF]"
                                        role="progressbar"
                                        aria-valuemin={0}
                                        aria-valuemax={totalQuestions}
                                        aria-valuenow={attemptedCount}
                                    >
                                        <div
                                            className="h-full rounded-full bg-[#62577F] transition-all duration-300"
                                            style={{ width: `${totalQuestions ? (attemptedCount / totalQuestions) * 100 : 0}%` }}
                                        />
                                    </div>
                                </div>
                            )}
                        </motion.header>

                        {/* Result Hero */}
                        {isSubmitted && (
                            <motion.section
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="relative mt-7 flex flex-col items-center gap-7 overflow-hidden rounded-3xl border border-[#E5E0EF] bg-gradient-to-br from-white/85 via-[#F4F1FA]/80 to-[#EAE5F4]/70 p-6 backdrop-blur-xl shadow-[0_18px_48px_-24px_rgba(98,87,127,0.28)] sm:flex-row sm:p-8"
                            >
                                <div
                                    className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full p-[6px] shadow-[0_10px_28px_-10px_rgba(98,87,127,0.4)]"
                                    style={{
                                        background: `conic-gradient(#62577F 0deg, #82779F ${percent * 3.6}deg, rgba(229,224,239,0.85) 0deg)`,
                                    }}
                                >
                                    <div className="flex h-full w-full items-center justify-center rounded-full bg-white/95">
                                        <span className="text-3xl font-bold text-gradient tabular-nums">{percent}%</span>
                                    </div>
                                </div>
                                <div className="flex-1 text-center sm:text-left">
                                    <div className="flex items-center justify-center gap-2 sm:justify-start">
                                        <Trophy className="h-5 w-5 text-amber-500" aria-hidden="true" />
                                        <h2 className="text-xl font-bold text-slate-900">
                                            {t('mockTest.scored', { score, total: totalQuestions })}
                                        </h2>
                                    </div>
                                    <p className={`mt-2 inline-block rounded-full px-3 py-1 text-sm font-semibold ${verdict.className}`}>{verdict.text}</p>
                                    <div className="mt-5 flex flex-wrap justify-center gap-3 sm:justify-start">
                                        <button type="button" onClick={handleRetake} className="btn-primary">
                                            <RotateCcw className="h-4 w-4" aria-hidden="true" /> {t('mockTest.retake')}
                                        </button>
                                        <button type="button" onClick={() => navigate('/dashboard?tab=tests')} className="btn-secondary">
                                            {t('common.backToDashboard')}
                                        </button>
                                    </div>
                                </div>
                            </motion.section>
                        )}

                        {/* Questions */}
                        <TranslationStatusBanner
                            isTranslating={isTranslating}
                            error={translationError}
                            onRetry={retry}
                            className="mt-6"
                        />
                        <div className="mt-6 space-y-4">
                            {mockTestData.questions.map((item, questionIndex) => {
                                const selected = answers[questionIndex];
                                const gotItRight = isSubmitted && selected === item.correctOptionIndex;

                                return (
                                    <motion.fieldset
                                        key={`${item.question}-${questionIndex}`}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: Math.min(questionIndex, 10) * 0.03 }}
                                        className="card p-5 sm:p-6"
                                    >
                                        <legend className="sr-only">{t('mockTest.questionLabel', { num: questionIndex + 1 })}</legend>
                                        <div className="flex items-start justify-between gap-3">
                                            <h3 className="text-base font-semibold leading-relaxed text-slate-900">
                                                <span className="mr-2 text-slate-400">{questionIndex + 1}.</span>
                                                {tr(item.question)}
                                            </h3>
                                            {isSubmitted &&
                                                (gotItRight ? (
                                                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-label={t('mockTest.correct')} />
                                                ) : (
                                                    <XCircle className="h-5 w-5 shrink-0 text-rose-500" aria-label={selected === undefined ? t('mockTest.notAnswered') : t('mockTest.incorrect')} />
                                                ))}
                                        </div>

                                        <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                                            {item.options.map((option, optionIndex) => {
                                                const isSelected = selected === optionIndex;
                                                const isCorrect = optionIndex === item.correctOptionIndex;
                                                const isWrongSelection = isSubmitted && isSelected && !isCorrect;
                                                const showCorrect = isSubmitted && isCorrect;

                                                return (
                                                    <button
                                                        key={`${option}-${optionIndex}`}
                                                        type="button"
                                                        aria-pressed={isSelected}
                                                        onClick={() => handleOptionSelect(questionIndex, optionIndex)}
                                                        disabled={isSubmitted}
                                                        className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors disabled:cursor-default ${
                                                            showCorrect
                                                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                                                : isWrongSelection
                                                                  ? 'border-rose-300 bg-rose-50 text-rose-800'
                                                                  : isSelected
                                                                    ? 'border-brand-500 bg-brand-50 text-brand-800 ring-1 ring-brand-500'
                                                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        <span
                                                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold ${
                                                                isSelected || showCorrect ? 'bg-white/80' : 'bg-slate-100 text-slate-600'
                                                            }`}
                                                        >
                                                            {String.fromCharCode(65 + optionIndex)}
                                                        </span>
                                                        <span className="pt-0.5">{tr(option)}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {isSubmitted && (
                                            <p className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-600">
                                                <span className="font-semibold text-slate-800">{t('mockTest.explanationLabel')}</span>
                                                {item.explanation ? tr(item.explanation) : t('mockTest.noExplanation')}
                                            </p>
                                        )}
                                    </motion.fieldset>
                                );
                            })}
                        </div>

                        {!isSubmitted && (
                            <div className="sticky bottom-4 mt-8 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur">
                                <span className="text-sm text-slate-600">
                                    {unanswered > 0
                                        ? unanswered === 1
                                            ? t('mockTest.questionsLeftOne')
                                            : t('mockTest.questionsLeftMany', { count: unanswered })
                                        : t('mockTest.allAnswered')}
                                </span>
                                <button type="button" onClick={requestSubmit} className="btn-primary">
                                    {t('mockTest.submitTest')}
                                </button>
                            </div>
                        )}

                        {isSubmitted && (
                            <StudyMaterialSection
                                studyMaterial={studyMaterial}
                                isLoading={isStudyLoading}
                                errorMsg={studyErrorMsg}
                                onGenerate={handleGenerateStudyMaterial}
                                description={t('mockTest.studyDesc')}
                            />
                        )}
                    </>
                )}
            </div>

            <ConfirmationModal
                isOpen={confirmSubmit}
                tone="primary"
                title={t('mockTest.confirmTitle')}
                message={
                    unanswered === 1
                        ? t('mockTest.confirmMessageOne')
                        : t('mockTest.confirmMessageMany', { count: unanswered })
                }
                confirmLabel={t('mockTest.confirmBtn')}
                onConfirm={handleSubmitTest}
                onCancel={() => setConfirmSubmit(false)}
            />
        </DashboardLayout>
    );
};

export default MockTest;
