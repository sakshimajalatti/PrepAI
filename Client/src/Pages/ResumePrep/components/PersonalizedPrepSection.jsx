
import React, { useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  AlertCircle,
  ChevronDown,
  Code2,
  FolderGit2,
  MessageSquare,
  Mic,
  Sparkles,
  Target,
} from 'lucide-react'
import axiosInstance from '../../../utils/axiosInstance'
import { API_PATHS } from '../../../utils/apiPath'
import { formatDate } from '../../../utils/helper'
import AIResponsePreview from '../../InterviewPrep/components/AIResponsePreview'
import Drawer from '../../../components/Drawer'
import EmptyState from '../../../components/ui/EmptyState'
import Spinner from '../../../components/ui/Spinner'
import { useTranslation } from '../../../i18n/useTranslation'
import { useDynamicTranslation } from '../../../i18n/useDynamicTranslation'
import TranslationStatusBanner from '../../../components/ui/TranslationStatusBanner'

const CATEGORY_CONFIG = {
  technical: {
    labelKey: 'resume.prep.categories.technical',
    icon: Code2,
    badge: 'bg-[#F0ECF7] text-[#62577F]',
  },
  project_experience: {
    labelKey: 'resume.prep.categories.project_experience',
    icon: FolderGit2,
    badge: 'bg-[#EDF0F8] text-[#59647F]',
  },
  skill_gap: {
    labelKey: 'resume.prep.categories.skill_gap',
    icon: Target,
    badge: 'bg-[#F5F0E8] text-[#8A704C]',
  },
  hr_behavioral: {
    labelKey: 'resume.prep.categories.hr_behavioral',
    icon: MessageSquare,
    badge: 'bg-[#F1EDF7] text-[#75658F]',
  },
}

const DIFFICULTY_CONFIG = {
  beginner: {
    labelKey: 'resume.prep.difficulties.beginner',
    badge: 'bg-[#EDF4EF] text-[#55745D]',
  },
  intermediate: {
    labelKey: 'resume.prep.difficulties.intermediate',
    badge: 'bg-[#F5F0E8] text-[#8A704C]',
  },
  advanced: {
    labelKey: 'resume.prep.difficulties.advanced',
    badge: 'bg-[#F7ECEE] text-[#9A6069]',
  },
}

const PersonalizedQuestionCard = ({ item, index, onExplain, t, tr }) => {
  const [expanded, setExpanded] = useState(false)
  const answerId = useId()
  const catMeta = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.technical
  const diffMeta = DIFFICULTY_CONFIG[item.difficulty] || DIFFICULTY_CONFIG.intermediate

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E5E0EF] bg-white px-5 py-4 shadow-sm transition-all hover:border-[#B9B3D2] hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls={answerId}
          className="flex flex-1 cursor-pointer flex-col gap-2 text-left"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#A09BAE]">
              Q{index + 1}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${catMeta.badge}`}>
              {t(catMeta.labelKey)}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${diffMeta.badge}`}>
              {t(diffMeta.labelKey)}
            </span>
            {item.focusTag && (
              <span className="rounded-full bg-[#F2F1F5] px-2.5 py-1 text-[11px] font-medium text-[#777482]">
                {item.focusTag}
              </span>
            )}
          </div>

          <h3 className="text-sm font-semibold leading-relaxed text-[#454451] md:text-base">
            {tr(item.question)}
          </h3>

          {item.rationale && (
            <p className="text-xs leading-relaxed text-[#777482]">
              {tr(item.rationale)}
            </p>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="hidden cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#82779F] transition-colors hover:bg-[#F0ECF7] sm:flex"
            onClick={() => {
              setExpanded(true)
              onExplain(item.question)
            }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t('session.explain')}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? t('session.hideAnswer') : t('session.showAnswer')}
            className="cursor-pointer rounded-lg p-2 text-[#A09BAE] transition-colors hover:bg-[#F0ECF7] hover:text-[#62577F]"
          >
            <ChevronDown
              className={`h-5 w-5 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {expanded && (
        <div id={answerId} className="mt-4 border-t border-[#EEEAF4] pt-4">
          <AIResponsePreview content={item.answer ? tr(item.answer) : t('resume.prep.noModelAnswer')} />

          <button
            type="button"
            className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#82779F] hover:underline sm:hidden"
            onClick={() => onExplain(item.question)}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t('session.explainConcept')}
          </button>
        </div>
      )}
    </div>
  )
}

const PersonalizedPrepSection = ({
  resume,
  preference,
  skillGap,
  prep,
  onPrepGenerated,
  onGoToUpload,
  onGoToRole,
}) => {
  const navigate = useNavigate()
  const { t } = useTranslation()

  const [selectedCategories, setSelectedCategories] = useState([
    'technical',
    'project_experience',
    'skill_gap',
    'hr_behavioral',
  ])

  const [selectedDifficulties, setSelectedDifficulties] = useState([
    'beginner',
    'intermediate',
    'advanced',
  ])

  const [questionsPerCategory, setQuestionsPerCategory] = useState(3)
  const [interviewQuestionCount, setInterviewQuestionCount] = useState(6)
  const [startingInterview, setStartingInterview] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')

  // Filters for generated questions
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [difficultyFilter, setDifficultyFilter] = useState('all')

  // Concept explanation drawer
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [explainLoading, setExplainLoading] = useState(false)
  const [explainError, setExplainError] = useState('')
  const [explanation, setExplanation] = useState(null)

  const toggleItem = (list, setList, value) => {
    if (list.includes(value)) {
      if (list.length === 1) {
        toast(t('resume.prep.selectAtLeastOne'))
        return
      }
      setList(list.filter((x) => x !== value))
    } else {
      setList([...list, value])
    }
  }

  const handleStartResumeInterview = async () => {
    if (startingInterview) return
    setError('')
    setStartingInterview(true)

    try {
      const res = await axiosInstance.post(API_PATHS.RESUME.START_INTERVIEW, {
        numberOfQuestions: interviewQuestionCount,
      })

      const created = res.data?.mockInterview

      if (!created?._id) {
        throw new Error('Could not create your resume-based interview session.')
      }

      toast.success(t('resume.prep.interviewCreated'))
      navigate(`/ai-mock-interview/${created._id}`)
    } catch (err) {
      const message =
        err.response?.data?.message || err.message || t('resume.prep.interviewError')

      setError(message)
      toast.error(message)
    } finally {
      setStartingInterview(false)
    }
  }

  const handleGenerate = async () => {
    setError('')
    setGenerating(true)

    try {
      const res = await axiosInstance.post(API_PATHS.RESUME.GENERATE_PREP, {
        role: preference?.role || '',
        experienceLevel: preference?.experienceLevel || '0-2 years',
        categories: selectedCategories,
        difficulties: selectedDifficulties,
        questionsPerCategory,
      })

      onPrepGenerated(res.data?.personalizedPrep)
      setCategoryFilter('all')
      setDifficultyFilter('all')
      toast.success(t('resume.prep.prepGenerated'))
    } catch (err) {
      const message =
        err.response?.data?.message || t('resume.prep.prepError')

      setError(message)
      toast.error(message)
    } finally {
      setGenerating(false)
    }
  }

  const handleExplainConcept = async (questionText) => {
    setDrawerOpen(true)
    setExplainLoading(true)
    setExplainError('')
    setExplanation(null)

    try {
      const res = await axiosInstance.post(API_PATHS.AI.GENERATE_EXPLANATION, {
        question: questionText,
      })

      setExplanation(res.data)
    } catch (err) {
      setExplainError(
        err.response?.data?.message || t('resume.prep.explainError')
      )
    } finally {
      setExplainLoading(false)
    }
  }

  const questions = useMemo(() => prep?.questions || [], [prep?.questions])

  const prepTexts = useMemo(() => {
    const list = []
    if (prep?.summary) list.push(prep.summary)
    questions.forEach((q) => {
      if (q?.question) list.push(q.question)
      if (q?.rationale) list.push(q.rationale)
      if (q?.answer) list.push(q.answer)
    })
    if (explanation?.title) list.push(explanation.title)
    if (explanation?.explanation) list.push(explanation.explanation)
    return list
  }, [prep?.summary, questions, explanation?.title, explanation?.explanation])

  const { tr, isTranslating, translationError, retry } = useDynamicTranslation(prepTexts)

  const filteredQuestions = useMemo(
    () =>
      questions.filter((q) => {
        if (categoryFilter !== 'all' && q.category !== categoryFilter) return false
        if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false
        return true
      }),
    [questions, categoryFilter, difficultyFilter]
  )

  if (!resume) {
    return (
      <EmptyState
        icon={Sparkles}
        title={t('resume.prep.uploadFirstTitle')}
        description={t('resume.prep.uploadFirstDesc')}
        action={
          <button
            type="button"
            className="rounded-xl bg-[#625D75] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#454451]"
            onClick={onGoToUpload}
          >
            {t('resume.gap.goToUpload')}
          </button>
        }
      />
    )
  }

  if (!preference?.role) {
    return (
      <EmptyState
        icon={Sparkles}
        title={t('resume.prep.chooseRoleTitle')}
        description={t('resume.prep.chooseRoleDesc')}
        action={
          <button
            type="button"
            className="rounded-xl bg-[#625D75] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#454451]"
            onClick={onGoToRole}
          >
            {t('resume.gap.goToRole')}
          </button>
        }
      />
    )
  }

  const gapCount =
    (skillGap?.missingSkills?.length || 0) +
    (skillGap?.needsImprovementSkills?.length || 0)

  return (
    <div className="space-y-6">

      {/* Generation Controls */}
      <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#454451]">
              {t('resume.prep.title')}
            </h2>

            <p className="mt-1 text-sm leading-relaxed text-[#777482]">
              {gapCount > 1
                ? t('resume.prep.tailoredWithGaps', { role: preference.role, count: gapCount })
                : gapCount === 1
                  ? t('resume.prep.tailoredWithGapOne', { role: preference.role })
                  : t('resume.prep.tailoredFor', { role: preference.role })}
            </p>
          </div>

          {prep?.generatedAt && (
            <span className="shrink-0 rounded-full bg-[#F0ECF7] px-3 py-1.5 text-xs font-medium text-[#62577F]">
              {t('common.updated', { date: formatDate(prep.generatedAt) })}
            </span>
          )}
        </div>

        {/* Category toggles */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-wide text-[#82779F]">
              {t('resume.prep.questionCategories')}
            </p>

            <div className="flex flex-wrap gap-2">
              {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => {
                const active = selectedCategories.includes(key)
                const Icon = cfg.icon

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleItem(selectedCategories, setSelectedCategories, key)}
                    aria-pressed={active}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'border-[#625D75] bg-[#625D75] text-white shadow-sm'
                        : 'border-[#E5E0EF] bg-white text-[#777482] hover:border-[#B9B3D2] hover:bg-[#F8F6FB]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(cfg.labelKey)}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-wide text-[#82779F]">
              {t('resume.prep.difficultyAndCount')}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {Object.entries(DIFFICULTY_CONFIG).map(([key, cfg]) => {
                const active = selectedDifficulties.includes(key)

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleItem(selectedDifficulties, setSelectedDifficulties, key)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-full border px-3 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'border-[#625D75] bg-[#625D75] text-white shadow-sm'
                        : 'border-[#E5E0EF] bg-white text-[#777482] hover:border-[#B9B3D2] hover:bg-[#F8F6FB]'
                    }`}
                  >
                    {t(cfg.labelKey)}
                  </button>
                )
              })}

              <select
                aria-label={t('resume.prep.difficultyAndCount')}
                value={questionsPerCategory}
                onChange={(e) => setQuestionsPerCategory(Number(e.target.value))}
                className="rounded-xl border border-[#E5E0EF] bg-white px-3 py-2 text-xs font-medium text-[#454451] outline-none transition-colors focus:border-[#82779F] focus:ring-2 focus:ring-[#DCD8EB]"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {t('resume.prep.perCategory', { count: n })}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEEAF4] pt-4">
          <p className="text-xs leading-relaxed text-[#777482]">
            {t('resume.prep.totalToGenerate', { count: selectedCategories.length * questionsPerCategory })}

            {!skillGap?.analyzedAt && (
              <span className="ml-1 text-[#9A7950]">
                {t('resume.prep.runStep3Hint')}
              </span>
            )}
          </p>

          <button
            type="button"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#625D75] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#454451] disabled:cursor-not-allowed disabled:opacity-60"
            onClick={handleGenerate}
            disabled={generating}
          >
            {generating ? (
              <Spinner />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}

            {generating
              ? t('resume.prep.generatingBtn')
              : questions.length > 0
                ? t('resume.prep.regenerateBtn')
                : t('resume.prep.generateBtn')}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="flex-1">{error}</p>
        </div>
      )}

      {generating && (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-pulse space-y-3 rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm"
            >
              <div className="flex gap-2">
                <div className="h-5 w-20 rounded-full bg-[#F0ECF7]" />
                <div className="h-5 w-16 rounded-full bg-[#F0ECF7]" />
              </div>
              <div className="h-4 w-3/4 rounded bg-[#EAE6F1]" />
              <div className="h-3 w-1/2 rounded bg-[#F0ECF7]" />
            </div>
          ))}
        </div>
      )}

      {/* Start Resume-Based AI Interview */}
      <div className="overflow-hidden rounded-2xl border border-[#DCD8EB] bg-gradient-to-r from-[#F0ECF7] via-white to-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#625D75] text-white shadow-sm">
              <Mic className="h-5 w-5" aria-hidden="true" />
            </span>

            <div>
              <h2 className="text-base font-semibold text-[#454451]">
                {t('resume.prep.startInterviewTitle')}
              </h2>

              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#777482]">
                {t('resume.prep.startInterviewDesc')}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <select
              aria-label={t('resume.prep.interviewCountAria')}
              value={interviewQuestionCount}
              onChange={(e) => setInterviewQuestionCount(Number(e.target.value))}
              disabled={startingInterview}
              className="rounded-xl border border-[#E5E0EF] bg-white px-3 py-2.5 text-xs font-medium text-[#454451] outline-none focus:border-[#82779F] focus:ring-2 focus:ring-[#DCD8EB] disabled:opacity-60"
            >
              {[5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {t('resume.prep.questionsOption', { count: n })}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleStartResumeInterview}
              disabled={startingInterview}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#625D75] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#454451] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {startingInterview ? (
                <Spinner />
              ) : (
                <Mic className="h-4 w-4" aria-hidden="true" />
              )}

              {startingInterview
                ? t('resume.prep.preparingInterview')
                : t('resume.prep.startInterviewBtn')}
            </button>
          </div>
        </div>
      </div>

      {/* Results + Filter Bar */}
      {!generating && questions.length > 0 && (
        <div className="space-y-4">
          <TranslationStatusBanner
            isTranslating={isTranslating}
            error={translationError}
            onRetry={retry}
          />
          {prep.summary && (
            <div className="rounded-xl border border-[#DCD8EB] bg-[#F5F2FA] px-4 py-3 text-sm leading-relaxed text-[#62577F]">
              {tr(prep.summary)}
            </div>
          )}

          {/* Filter pills */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label={t('resume.prep.filterByCategory')}
            >
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  categoryFilter === 'all'
                    ? 'bg-[#625D75] text-white'
                    : 'bg-white text-[#777482] ring-1 ring-[#E5E0EF] hover:bg-[#F8F6FB]'
                }`}
              >
                {t('common.all')} ({questions.length})
              </button>

              {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => {
                const count = questions.filter((q) => q.category === key).length
                if (count === 0) return null

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCategoryFilter(key)}
                    className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      categoryFilter === key
                        ? 'bg-[#625D75] text-white'
                        : 'bg-white text-[#777482] ring-1 ring-[#E5E0EF] hover:bg-[#F8F6FB]'
                    }`}
                  >
                    {t(cfg.labelKey)} ({count})
                  </button>
                )
              })}
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label={t('resume.prep.filterByDifficulty')}
            >
              {['all', 'beginner', 'intermediate', 'advanced'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficultyFilter(lvl)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    difficultyFilter === lvl
                      ? 'bg-[#EAE5F4] text-[#62577F]'
                      : 'text-[#777482] hover:bg-[#F0ECF7] hover:text-[#454451]'
                  }`}
                >
                  {lvl === 'all' ? t('common.all') : t(`resume.prep.difficulties.${lvl}`)}
                </button>
              ))}
            </div>
          </div>

          {filteredQuestions.length > 0 ? (
            <div className="space-y-3">
              {filteredQuestions.map((item, idx) => (
                <PersonalizedQuestionCard
                  key={`${item.question.slice(0, 40)}-${idx}`}
                  item={item}
                  index={idx}
                  onExplain={handleExplainConcept}
                  t={t}
                  tr={tr}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E5E0EF] bg-white px-6 py-10 text-center text-sm text-[#777482] shadow-sm">
              {t('resume.prep.noMatches')}
            </div>
          )}
        </div>
      )}

      {/* Concept Explanation Side Drawer */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={explanation?.title ? tr(explanation.title) : t('resume.prep.aiExplainTitle')}
      >
        {explainLoading ? (
          <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 text-[#777482]">
            <Spinner className="h-6 w-6 text-[#82779F]" />
            <span className="text-sm">{t('session.generatingExplanation')}</span>
          </div>
        ) : explainError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {explainError}
          </div>
        ) : explanation ? (
          <AIResponsePreview content={tr(explanation.explanation)} />
        ) : null}
      </Drawer>
    </div>
  )
}

export default PersonalizedPrepSection
