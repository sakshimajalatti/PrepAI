import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import moment from 'moment';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, RotateCcw, Trophy, XCircle } from 'lucide-react';
import DashboardLayout from '../../components/Layouts/DashboardLayout';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import { yearsLabel } from '../../utils/helper';
import StudyMaterialSection from '../../components/StudyMaterial/StudyMaterialSection';
import ConfirmationModal from '../../components/Cards/ConfirmationModal';
import BackLink from '../../components/ui/BackLink';
import EmptyState from '../../components/ui/EmptyState';
import { PageLoader } from '../../components/ui/Spinner';
import useDocumentTitle from '../../hooks/useDocumentTitle';

/** Grade text + colour for the result card. */
const verdictFor = (percent) => {
    if (percent >= 80) return { text: 'Excellent work!', className: 'text-emerald-700 bg-emerald-50' };
    if (percent >= 60) return { text: 'Good job, a little more practice.', className: 'text-brand-700 bg-brand-50' };
    if (percent >= 40) return { text: 'Getting there. Review the explanations below.', className: 'text-amber-700 bg-amber-50' };
    return { text: 'Keep practising. The study material below will help.', className: 'text-rose-700 bg-rose-50' };
};

const MockTest = () => {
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
    useDocumentTitle(mockTestData?.role ? `${mockTestData.role} · Mock test` : 'Mock test');

    const totalQuestions = mockTestData?.questions?.length || 0;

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
                    ? "This mock test doesn't exist or was deleted."
                    : 'Failed to load the mock test. Please try again later.'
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
            setStudyErrorMsg(error?.response?.data?.message || 'Failed to generate study material. Please try again.');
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

    const verdict = verdictFor(percent);

    return (
        <DashboardLayout>
            <div className="page max-w-4xl">
                <BackLink />

                {isLoading ? (
                    <PageLoader label="Loading mock test..." />
                ) : !mockTestData ? (
                    <EmptyState icon={AlertCircle} title="Mock test unavailable" description={errorMsg || 'Mock test not found.'} />
                ) : (
                    <>
                        {/* Header */}
                        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card p-6 sm:p-8">
                            <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Mock test</p>
                            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{mockTestData.role}</h1>
                            <p className="mt-1 text-slate-600">{mockTestData.topicsToFocus}</p>
                            {mockTestData.note && <p className="mt-3 text-sm text-slate-500">{mockTestData.note}</p>}
                            <div className="mt-4 flex flex-wrap gap-2">
                                <span className="badge bg-slate-100 text-slate-700">{yearsLabel(mockTestData.experience)}</span>
                                <span className="badge bg-emerald-50 text-emerald-700">{totalQuestions} questions</span>
                                <span className="badge bg-slate-100 text-slate-700">
                                    Updated {moment(mockTestData.updatedAt).format('DD MMM YYYY')}
                                </span>
                            </div>

                            {/* Progress */}
                            {!isSubmitted && (
                                <div className="mt-6">
                                    <div className="mb-1.5 flex justify-between text-xs font-medium text-slate-500">
                                        <span>Progress</span>
                                        <span>{attemptedCount} / {totalQuestions} answered</span>
                                    </div>
                                    <div
                                        className="h-2 overflow-hidden rounded-full bg-slate-100"
                                        role="progressbar"
                                        aria-valuemin={0}
                                        aria-valuemax={totalQuestions}
                                        aria-valuenow={attemptedCount}
                                    >
                                        <div
                                            className="h-full rounded-full bg-brand-600 transition-all duration-300"
                                            style={{ width: `${totalQuestions ? (attemptedCount / totalQuestions) * 100 : 0}%` }}
                                        />
                                    </div>
                                </div>
                            )}
                        </motion.div>

                        {/* Result */}
                        {isSubmitted && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="card mt-6 flex flex-col items-center gap-6 p-6 sm:flex-row sm:p-8"
                            >
                                <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-full border-8 border-brand-100 bg-white">
                                    <span className="text-3xl font-bold text-slate-900">{percent}%</span>
                                </div>
                                <div className="flex-1 text-center sm:text-left">
                                    <div className="flex items-center justify-center gap-2 sm:justify-start">
                                        <Trophy className="h-5 w-5 text-amber-500" aria-hidden="true" />
                                        <h2 className="text-lg font-semibold text-slate-900">
                                            You scored {score} out of {totalQuestions}
                                        </h2>
                                    </div>
                                    <p className={`mt-2 inline-block rounded-lg px-3 py-1 text-sm font-medium ${verdict.className}`}>{verdict.text}</p>
                                    <div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">
                                        <button type="button" onClick={handleRetake} className="btn-primary">
                                            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retake test
                                        </button>
                                        <button type="button" onClick={() => navigate('/dashboard?tab=tests')} className="btn-secondary">
                                            Back to dashboard
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Questions */}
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
                                        <legend className="sr-only">Question {questionIndex + 1}</legend>
                                        <div className="flex items-start justify-between gap-3">
                                            <h3 className="text-base font-semibold leading-relaxed text-slate-900">
                                                <span className="mr-2 text-slate-400">{questionIndex + 1}.</span>
                                                {item.question}
                                            </h3>
                                            {isSubmitted &&
                                                (gotItRight ? (
                                                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-label="Correct" />
                                                ) : (
                                                    <XCircle className="h-5 w-5 shrink-0 text-rose-500" aria-label={selected === undefined ? 'Not answered' : 'Incorrect'} />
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
                                                        <span className="pt-0.5">{option}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {isSubmitted && (
                                            <p className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-600">
                                                <span className="font-semibold text-slate-800">Explanation: </span>
                                                {item.explanation || 'No explanation provided.'}
                                            </p>
                                        )}
                                    </motion.fieldset>
                                );
                            })}
                        </div>

                        {!isSubmitted && (
                            <div className="sticky bottom-4 mt-8 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur">
                                <span className="text-sm text-slate-600">
                                    {unanswered > 0 ? `${unanswered} question${unanswered === 1 ? '' : 's'} left` : 'All questions answered'}
                                </span>
                                <button type="button" onClick={requestSubmit} className="btn-primary">
                                    Submit test
                                </button>
                            </div>
                        )}

                        {isSubmitted && (
                            <StudyMaterialSection
                                studyMaterial={studyMaterial}
                                isLoading={isStudyLoading}
                                errorMsg={studyErrorMsg}
                                onGenerate={handleGenerateStudyMaterial}
                                description="Get YouTube videos, articles and practice links based on the questions you got wrong."
                            />
                        )}
                    </>
                )}
            </div>

            <ConfirmationModal
                isOpen={confirmSubmit}
                tone="primary"
                title="Submit with unanswered questions?"
                message={`You haven't answered ${unanswered} question${unanswered === 1 ? '' : 's'}. Unanswered questions count as wrong.`}
                confirmLabel="Submit anyway"
                onConfirm={handleSubmitTest}
                onCancel={() => setConfirmSubmit(false)}
            />
        </DashboardLayout>
    );
};

export default MockTest;
