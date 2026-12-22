import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import moment from 'moment';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { AlertCircle, Plus } from 'lucide-react';
import DashboardLayout from '../../components/Layouts/DashboardLayout';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import RoleInfoHeader from './components/RoleInfoHeader';
import QuestionCard from '../../components/Cards/QuestionCard';
import AIResponsePreview from './components/AIResponsePreview';
import Drawer from '../../components/Drawer';
import SkeletonLoader from '../../components/Loaders/SkeletonLoader';
import BackLink from '../../components/ui/BackLink';
import EmptyState from '../../components/ui/EmptyState';
import Spinner, { PageLoader } from '../../components/ui/Spinner';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import { useTranslation } from '../../i18n/useTranslation';
import { useDynamicTranslation } from '../../i18n/useDynamicTranslation';
import TranslationStatusBanner from '../../components/ui/TranslationStatusBanner';

const InterviewPrep = () => {
  const { t } = useTranslation();
  const { sessionId } = useParams();
  const [sessionData, setSessionData] = useState(null);
  const [pageError, setPageError] = useState('');
  const [explanationError, setExplanationError] = useState('');
  const [openLearnMoreDrawer, setOpenLearnMoreDrawer] = useState(false);
  const [explanation, setExplanation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdateLoader, setIsUpdateLoader] = useState(false);
  const [isExplanationLoading, setIsExplanationLoading] = useState(false);
  useDocumentTitle(sessionData?.role ? t('session.pageTitleRole', { role: sessionData.role }) : t('session.pageTitle'));

  const fetchSessionDetailsById = async () => {
    try {
      const response = await axiosInstance.get(API_PATHS.SESSION.GET_ONE(sessionId));
      setSessionData(response.data?.session || null);
    } catch (error) {
      setPageError(
        error.response?.status === 404
          ? t('session.notFound')
          : t('session.loadError')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const generateConceptExplanation = async (question) => {
    try {
      setExplanationError('');
      setExplanation(null);
      setIsExplanationLoading(true);
      setOpenLearnMoreDrawer(true);
      const response = await axiosInstance.post(API_PATHS.AI.GENERATE_EXPLANATION, { question });
      if (response.data) setExplanation(response.data);
    } catch (error) {
      setExplanationError(error.response?.data?.message || t('session.explainError'));
    } finally {
      setIsExplanationLoading(false);
    }
  };

  const toggleQuestionPinStatus = async (id) => {
    try {
      const response = await axiosInstance.post(API_PATHS.QUESTION.PIN(id));
      if (response.data?.question) fetchSessionDetailsById();
    } catch {
      toast.error(t('session.pinError'));
    }
  };

  const uploadMoreQuestions = async () => {
    try {
      setIsUpdateLoader(true);
      const aiResponse = await axiosInstance.post(API_PATHS.AI.GENERATE_QUESTION, {
        role: sessionData?.role,
        experience: sessionData?.experience,
        topicsToFocus: sessionData?.topicsToFocus,
        numberOfQuestions: 10,
      });
      const response = await axiosInstance.post(API_PATHS.QUESTION.ADD_TO_SESSION, {
        sessionId,
        questions: aiResponse.data,
      });
      if (response.data) {
        toast.success(t('session.addedMoreToast'));
        fetchSessionDetailsById();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || t('common.somethingWentWrong'));
    } finally {
      setIsUpdateLoader(false);
    }
  };

  useEffect(() => {
    if (sessionId) fetchSessionDetailsById();
    // Re-fetch only when the session id in the URL changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const questions = useMemo(() => sessionData?.questions || [], [sessionData?.questions]);
  const pinnedCount = questions.filter((q) => q?.isPinned).length;

  const sessionTexts = useMemo(() => {
    const list = [];
    if (sessionData?.description) list.push(sessionData.description);
    questions.forEach((q) => {
      if (q?.question) list.push(q.question);
      if (q?.answer) list.push(q.answer);
    });
    if (explanation?.title) list.push(explanation.title);
    if (explanation?.explanation) list.push(explanation.explanation);
    return list;
  }, [sessionData?.description, questions, explanation?.title, explanation?.explanation]);

  const { tr, isTranslating, translationError, retry } = useDynamicTranslation(sessionTexts);

  return (
    <DashboardLayout>
      {/* When the explanation panel is open, the content shrinks to the space left of it (md+). */}
      <div className={`transition-[width] duration-300 ${openLearnMoreDrawer ? 'md:w-[58vw] lg:w-[64vw]' : 'w-full'}`}>
      <div className="page">
        <BackLink />

        {isLoading ? (
          <PageLoader label={t('session.loading')} />
        ) : !sessionData ? (
          <EmptyState icon={AlertCircle} title={t('session.unavailable')} description={pageError || t('session.notFound')} />
        ) : (
          <>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
              <RoleInfoHeader
                role={sessionData.role || ''}
                topicsToFocus={sessionData.topicsToFocus || ''}
                experience={sessionData.experience ?? ''}
                questions={questions.length}
                description={sessionData.description ? tr(sessionData.description) : ''}
                lastUpdated={sessionData.updatedAt ? moment(sessionData.updatedAt).format('DD MMM YYYY') : ''}
              />
            </motion.div>

            <TranslationStatusBanner
              isTranslating={isTranslating}
              error={translationError}
              onRetry={retry}
              className="mt-5"
            />

            <div className="mb-4 mt-10 flex items-end justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{t('session.heading')}</h2>
                <p className="text-sm text-slate-500">
                  {pinnedCount
                    ? t('session.subheadingPinned', { count: questions.length, pinned: pinnedCount })
                    : t('session.subheading', { count: questions.length })}
                </p>
              </div>
            </div>

            <AnimatePresence>
              {questions.map((data, index) => (
                <motion.div
                  key={data._id || index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(index, 10) * 0.03 }}
                >
                  <QuestionCard
                    index={index}
                    question={tr(data?.question)}
                    answer={tr(data?.answer)}
                    onLearnMore={() => generateConceptExplanation(data.question)}
                    isPinned={data?.isPinned}
                    onTogglePin={() => toggleQuestionPinStatus(data._id)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>

            {questions.length > 0 && (
              <div className="mt-8 flex justify-center">
                <button className="btn-secondary" disabled={isUpdateLoader} onClick={uploadMoreQuestions}>
                  {isUpdateLoader ? <><Spinner /> {t('session.generating')}</> : <><Plus className="h-4 w-4" aria-hidden="true" /> {t('session.generateMore')}</>}
                </button>
              </div>
            )}
          </>
        )}
      </div>
      </div>

      <Drawer
        isOpen={openLearnMoreDrawer}
        onClose={() => setOpenLearnMoreDrawer(false)}
        title={isExplanationLoading ? t('session.generatingExplanation') : (explanation?.title ? tr(explanation.title) : t('session.conceptExplanation'))}
      >
        {isExplanationLoading && <SkeletonLoader />}
        {!isExplanationLoading && explanationError && (
          <p role="alert" className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{explanationError}</span>
          </p>
        )}
        {!isExplanationLoading && explanation && <AIResponsePreview content={tr(explanation?.explanation)} />}
      </Drawer>
    </DashboardLayout>
  );
};

export default InterviewPrep;
