import React, { useEffect, useState } from 'react';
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

const InterviewPrep = () => {
  const { sessionId } = useParams();
  const [sessionData, setSessionData] = useState(null);
  const [pageError, setPageError] = useState('');
  const [explanationError, setExplanationError] = useState('');
  const [openLearnMoreDrawer, setOpenLearnMoreDrawer] = useState(false);
  const [explanation, setExplanation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdateLoader, setIsUpdateLoader] = useState(false);
  const [isExplanationLoading, setIsExplanationLoading] = useState(false);
  useDocumentTitle(sessionData?.role ? `${sessionData.role} · Q&A` : 'Interview Q&A');

  const fetchSessionDetailsById = async () => {
    try {
      const response = await axiosInstance.get(API_PATHS.SESSION.GET_ONE(sessionId));
      setSessionData(response.data?.session || null);
    } catch (error) {
      setPageError(
        error.response?.status === 404
          ? "This session doesn't exist or was deleted."
          : 'Failed to load the session. Please try again later.'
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
      setExplanationError(error.response?.data?.message || 'Failed to generate an explanation. Please try again.');
    } finally {
      setIsExplanationLoading(false);
    }
  };

  const toggleQuestionPinStatus = async (id) => {
    try {
      const response = await axiosInstance.post(API_PATHS.QUESTION.PIN(id));
      if (response.data?.question) fetchSessionDetailsById();
    } catch {
      toast.error("Couldn't update the pin. Please try again.");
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
        toast.success('Added 10 more questions');
        fetchSessionDetailsById();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong!');
    } finally {
      setIsUpdateLoader(false);
    }
  };

  useEffect(() => {
    if (sessionId) fetchSessionDetailsById();
    // Re-fetch only when the session id in the URL changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const questions = sessionData?.questions || [];
  const pinnedCount = questions.filter((q) => q?.isPinned).length;

  return (
    <DashboardLayout>
      {/* When the explanation panel is open, the content shrinks to the space left of it (md+). */}
      <div className={`transition-[width] duration-300 ${openLearnMoreDrawer ? 'md:w-[58vw] lg:w-[64vw]' : 'w-full'}`}>
      <div className="page">
        <BackLink />

        {isLoading ? (
          <PageLoader label="Loading session..." />
        ) : !sessionData ? (
          <EmptyState icon={AlertCircle} title="Session unavailable" description={pageError || 'Session not found.'} />
        ) : (
          <>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
              <RoleInfoHeader
                role={sessionData.role || ''}
                topicsToFocus={sessionData.topicsToFocus || ''}
                experience={sessionData.experience ?? ''}
                questions={questions.length}
                description={sessionData.description || ''}
                lastUpdated={sessionData.updatedAt ? moment(sessionData.updatedAt).format('DD MMM YYYY') : ''}
              />
            </motion.div>

            <div className="mb-4 mt-10 flex items-end justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Interview questions</h2>
                <p className="text-sm text-slate-500">
                  {questions.length} questions{pinnedCount ? ` · ${pinnedCount} pinned` : ''} · click a question to see the answer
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
                    question={data?.question}
                    answer={data?.answer}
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
                  {isUpdateLoader ? <><Spinner /> Generating...</> : <><Plus className="h-4 w-4" aria-hidden="true" /> Generate 10 more questions</>}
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
        title={isExplanationLoading ? 'Generating explanation...' : (explanation?.title || 'Concept explanation')}
      >
        {isExplanationLoading && <SkeletonLoader />}
        {!isExplanationLoading && explanationError && (
          <p role="alert" className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{explanationError}</span>
          </p>
        )}
        {!isExplanationLoading && explanation && <AIResponsePreview content={explanation?.explanation} />}
      </Drawer>
    </DashboardLayout>
  );
};

export default InterviewPrep;
