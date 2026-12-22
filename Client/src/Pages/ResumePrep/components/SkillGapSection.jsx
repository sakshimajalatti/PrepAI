
import React, { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react'
import axiosInstance from '../../../utils/axiosInstance'
import { API_PATHS } from '../../../utils/apiPath'
import { formatDate } from '../../../utils/helper'
import EmptyState from '../../../components/ui/EmptyState'
import Spinner from '../../../components/ui/Spinner'
import { useTranslation } from '../../../i18n/useTranslation'
import { useDynamicTranslation } from '../../../i18n/useDynamicTranslation'
import TranslationStatusBanner from '../../../components/ui/TranslationStatusBanner'

const PRIORITY_BADGE = {
  high: 'bg-rose-50 text-rose-700',
  medium: 'bg-amber-50 text-amber-700',
  low: 'bg-slate-100 text-slate-600',
}

const MatchRing = ({ percentage, t }) => {
  const safePct = Math.max(0, Math.min(100, Number(percentage) || 0))
  const radius = 46
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (safePct / 100) * circumference

  // Original chart colours preserved
  const colorClass =
    safePct >= 75
      ? 'text-emerald-500'
      : safePct >= 50
        ? 'text-brand-600'
        : safePct >= 30
          ? 'text-amber-500'
          : 'text-rose-500'

  const label =
    safePct >= 75
      ? t('resume.gap.strongMatch')
      : safePct >= 50
        ? t('resume.gap.goodFoundation')
        : safePct >= 30
          ? t('resume.gap.moderateGaps')
          : t('resume.gap.majorGaps')

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-28 w-28">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
          <circle
            cx="56"
            cy="56"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            className="text-slate-100"
          />
          <circle
            cx="56"
            cy="56"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className={`${colorClass} transition-all duration-700 ease-out`}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-[#454451]">{safePct}%</span>
          <span className="text-[10px] font-medium uppercase tracking-wide text-[#A09BAE]">
            {t('resume.gap.matchLabel')}
          </span>
        </div>
      </div>

      <span className="mt-2 text-xs font-semibold text-[#62577F]">{label}</span>
    </div>
  )
}

const SkillBucketCard = ({ title, icon: Icon, items, accent, t, tr }) => {
  // Open top-accented column (eliminates nested card-inside-card clutter)
  const styles = {
    emerald: {
      topBorder: 'border-emerald-400/80',
      iconBg: 'bg-emerald-500/10 text-emerald-600',
      countBg: 'bg-emerald-500/10 text-emerald-700',
      dot: 'bg-emerald-500',
    },
    amber: {
      topBorder: 'border-amber-400/80',
      iconBg: 'bg-amber-500/10 text-amber-600',
      countBg: 'bg-amber-500/10 text-amber-700',
      dot: 'bg-amber-500',
    },
    rose: {
      topBorder: 'border-rose-400/80',
      iconBg: 'bg-rose-500/10 text-rose-600',
      countBg: 'bg-rose-500/10 text-rose-700',
      dot: 'bg-rose-500',
    },
  }

  const st = styles[accent] || styles.emerald

  return (
    <div className={`flex flex-col border-t-2 ${st.topBorder} pt-4`}>
      <div className="mb-4 flex items-center gap-2.5">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${st.iconBg}`}>
          {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
        </span>

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        </div>

        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${st.countBg}`}>
          {items.length}
        </span>
      </div>

      {items.length > 0 ? (
        <div className="divide-y divide-slate-200/60">
          {items.map((item) => (
            <div
              key={item.skill}
              className="py-3 first:pt-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.chip}`}>
                  {item.skill}
                </span>

                <span className="text-[11px] font-medium uppercase tracking-wide text-[#A09BAE]">
                  {item.category}
                </span>
              </div>

              {item.evidence && (
                <p className="mt-2 text-xs leading-relaxed text-[#777482]">
                  {tr(item.evidence)}
                </p>
              )}

              {item.suggestion && (
                <p className="mt-1.5 text-xs font-medium text-[#454451]">
                  {t('resume.gap.tipPrefix')}{' '}
                  <span className="font-normal text-[#777482]">
                    {tr(item.suggestion)}
                  </span>
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-[#E5E0EF] px-3 py-6 text-center text-xs text-[#A09BAE]">
          {t('resume.gap.noSkillsBucket')}
        </p>
      )}
    </div>
  )
}

const SkillGapSection = ({
  resume,
  preference,
  analysis,
  onAnalysisComplete,
  onGoToUpload,
  onGoToRole,
  onNext,
}) => {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const hasResume = Boolean(resume)
  const targetRole = preference?.role || ''
  const targetSkills = preference?.selectedSkills || []
  const hasAnalysis = Boolean(analysis?.analyzedAt)

  const handleAnalyze = async () => {
    setError('')
    setLoading(true)

    try {
      const res = await axiosInstance.post(API_PATHS.RESUME.ANALYZE_SKILL_GAP, {
        role: targetRole,
        selectedSkills: targetSkills,
      })

      onAnalysisComplete(res.data?.skillGapAnalysis)
      toast.success(t('resume.gap.completeToast'))
    } catch (err) {
      const message =
        err.response?.data?.message || t('resume.gap.analyzeError')

      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  const matched = useMemo(() => analysis?.matchedSkills || [], [analysis?.matchedSkills])
  const improve = useMemo(() => analysis?.needsImprovementSkills || [], [analysis?.needsImprovementSkills])
  const missing = useMemo(() => analysis?.missingSkills || [], [analysis?.missingSkills])
  const totalSkills = matched.length + improve.length + missing.length

  const gapTexts = useMemo(() => {
    if (!hasAnalysis) return []
    const list = []
    if (analysis?.summary) list.push(analysis.summary)
    ;[...matched, ...improve, ...missing].forEach((item) => {
      if (item?.evidence) list.push(item.evidence)
      if (item?.suggestion) list.push(item.suggestion)
    })
    ;(analysis?.suggestions || []).forEach((s) => {
      if (s?.title) list.push(s.title)
      if (s?.description) list.push(s.description)
    })
    return list
  }, [hasAnalysis, analysis?.summary, analysis?.suggestions, matched, improve, missing])

  const { tr, isTranslating, translationError, retry } = useDynamicTranslation(gapTexts)

  if (!hasResume) {
    return (
      <EmptyState
        icon={Target}
        title={t('resume.gap.uploadFirstTitle')}
        description={t('resume.gap.uploadFirstDesc')}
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

  if (!targetRole || targetSkills.length === 0) {
    return (
      <EmptyState
        icon={Target}
        title={t('resume.gap.selectRoleTitle')}
        description={t('resume.gap.selectRoleDesc')}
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

  const pctSegment = (count) =>
    totalSkills > 0 ? `${(count / totalSkills) * 100}%` : '0%'

  return (
    <div className="space-y-6">

      {/* Action Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#454451]">
            {t('resume.gap.heading')}{' '}
            <span className="text-[#82779F]">{targetRole}</span>
          </h2>

          <p className="mt-1 text-sm leading-relaxed text-[#777482]">
            {targetSkills.length === 1
              ? t('resume.gap.comparingOne')
              : t('resume.gap.comparing', { count: targetSkills.length })}

            {analysis?.analyzedAt && (
              <span className="ml-1 text-[#A09BAE]">
                {t('resume.gap.lastAnalyzed', { date: formatDate(analysis.analyzedAt) })}
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#625D75] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#454451] disabled:cursor-not-allowed disabled:opacity-60"
          onClick={handleAnalyze}
          disabled={loading}
        >
          {loading ? (
            <Spinner />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          )}

          {loading
            ? t('resume.gap.analyzing')
            : hasAnalysis
              ? t('resume.gap.reanalyze')
              : t('resume.gap.analyzeBtn')}
        </button>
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

      {/* Loading skeleton */}
      {loading && (
        <div
          className="animate-pulse space-y-4 rounded-2xl border border-[#E5E0EF] bg-white p-6 shadow-sm"
          aria-hidden="true"
        >
          <div className="flex items-center gap-6">
            <div className="h-28 w-28 rounded-full bg-[#EAE6F1]" />

            <div className="flex-1 space-y-3">
              <div className="h-4 w-1/2 rounded bg-[#EAE6F1]" />
              <div className="h-3 w-5/6 rounded bg-[#F0ECF7]" />
              <div className="h-3 w-full rounded-full bg-[#F0ECF7]" />
            </div>
          </div>
        </div>
      )}

      {!loading && !hasAnalysis && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5E0EF] bg-white px-6 py-12 text-center shadow-sm">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F0ECF7] text-[#82779F]">
            <TrendingUp className="h-6 w-6" aria-hidden="true" />
          </span>

          <h3 className="text-base font-semibold text-[#454451]">
            {t('resume.gap.readyTitle')}
          </h3>

          <p className="mt-1 max-w-md text-sm leading-relaxed text-[#777482]">
            {t('resume.gap.readyDesc', { role: targetRole })}
          </p>

          <button
            type="button"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#625D75] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#454451]"
            onClick={handleAnalyze}
          >
            {t('resume.gap.runBtn')}
          </button>
        </div>
      )}

      {/* Results */}
      {!loading && hasAnalysis && (
        <>
          <TranslationStatusBanner
            isTranslating={isTranslating}
            error={translationError}
            onRetry={retry}
          />
          {/* Match Score Overview */}
          <div className="rounded-2xl border border-[#E5E0EF] bg-white p-6 shadow-sm">
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <MatchRing percentage={analysis.matchPercentage} t={t} />

              <div className="w-full flex-1">
                <h3 className="text-sm font-semibold text-[#454451]">
                  {t('resume.gap.readinessSummary')}
                </h3>

                <p className="mt-1 text-sm leading-relaxed text-[#777482]">
                  {analysis.summary ? tr(analysis.summary) : t('resume.gap.defaultSummary')}
                </p>

                {/* Original chart colours preserved */}
                <div className="mt-4">
                  <div
                    className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100"
                    aria-hidden="true"
                  >
                    <div
                      className="bg-emerald-500 transition-all duration-500"
                      style={{ width: pctSegment(matched.length) }}
                    />

                    <div
                      className="bg-amber-400 transition-all duration-500"
                      style={{ width: pctSegment(improve.length) }}
                    />

                    <div
                      className="bg-rose-500 transition-all duration-500"
                      style={{ width: pctSegment(missing.length) }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-4 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      {t('resume.gap.presentCount', { count: matched.length })}
                    </span>

                    <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                      {t('resume.gap.improveCount', { count: improve.length })}
                    </span>

                    <span className="inline-flex items-center gap-1.5 font-medium text-rose-700">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                      {t('resume.gap.missingCount', { count: missing.length })}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Three Categorized Skill Cards */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <SkillBucketCard
              title={t('resume.gap.presentTitle')}
              icon={CheckCircle2}
              items={matched}
              accent="emerald"
              t={t}
              tr={tr}
            />

            <SkillBucketCard
              title={t('resume.gap.improveTitle')}
              icon={AlertTriangle}
              items={improve}
              accent="amber"
              t={t}
              tr={tr}
            />

            <SkillBucketCard
              title={t('resume.gap.missingTitle')}
              icon={XCircle}
              items={missing}
              accent="rose"
              t={t}
              tr={tr}
            />
          </div>

          {/* Personalized Improvement Suggestions */}
          {analysis.suggestions?.length > 0 && (
            <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F0ECF7] text-[#82779F]">
                  <Lightbulb className="h-5 w-5" aria-hidden="true" />
                </span>

                <h3 className="text-base font-semibold text-[#454451]">
                  {t('resume.gap.suggestionsTitle')}
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {analysis.suggestions.map((item, idx) => (
                  <div
                    key={`${item.title}-${idx}`}
                    className="rounded-xl border border-[#E5E0EF] bg-[#FAF9FC] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#454451]">
                        {tr(item.title)}
                      </p>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${PRIORITY_BADGE[item.priority] || PRIORITY_BADGE.medium}`}
                      >
                        {t(`resume.gap.priority.${item.priority || 'medium'}`)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-[#777482]">
                      {tr(item.description)}
                    </p>

                    {item.relatedSkills?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.relatedSkills.map((sk) => (
                          <span
                            key={sk}
                            className="rounded-md bg-[#F0ECF7] px-2 py-1 text-[11px] font-medium text-[#62577F]"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {onNext && (
            <div className="flex justify-end">
              <button
                type="button"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#625D75] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#454451]"
                onClick={onNext}
              >
                {t('resume.gap.generatePrepBtn')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default SkillGapSection
