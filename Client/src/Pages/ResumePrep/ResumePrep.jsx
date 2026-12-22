
import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  Briefcase,
  CheckCircle2,
  FileText,
  Sparkles,
  Target,
} from 'lucide-react'
import DashboardLayout from '../../components/Layouts/DashboardLayout'
import BackLink from '../../components/ui/BackLink'
import { PageLoader } from '../../components/ui/Spinner'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import axiosInstance from '../../utils/axiosInstance'
import { API_PATHS } from '../../utils/apiPath'
import ResumeUploadSection from './components/ResumeUploadSection'
import JobPreferenceSection from './components/JobPreferenceSection'
import SkillGapSection from './components/SkillGapSection'
import PersonalizedPrepSection from './components/PersonalizedPrepSection'
import { useTranslation } from '../../i18n/useTranslation'

const STEP_IDS = [
  { id: 'resume', icon: FileText },
  { id: 'role', icon: Briefcase },
  { id: 'gap', icon: Target },
  { id: 'prep', icon: Sparkles },
]

const ResumePrep = () => {
  const { t } = useTranslation()
  useDocumentTitle(t('resume.pageTitle'))
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStep = searchParams.get('step')
  const activeStep = STEP_IDS.some((s) => s.id === rawStep) ? rawStep : 'resume'

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [resume, setResume] = useState(null)
  const [localPreference, setLocalPreference] = useState({
    role: '',
    experienceLevel: '0-2 years',
    recommendedSkills: [],
    selectedSkills: [],
    updatedAt: null,
  })

  const fetchMyResume = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await axiosInstance.get(API_PATHS.RESUME.ME)
      const doc = res.data?.resume || null
      setResume(doc)
      if (doc?.jobPreference) {
        setLocalPreference({
          role: doc.jobPreference.role || '',
          experienceLevel: doc.jobPreference.experienceLevel || '0-2 years',
          recommendedSkills: doc.jobPreference.recommendedSkills || [],
          selectedSkills: doc.jobPreference.selectedSkills || [],
          updatedAt: doc.jobPreference.updatedAt || null,
        })
      }
    } catch (err) {
      const message = err.response?.data?.message || t('resume.loadError')
      setLoadError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMyResume()
  }, [])

  const goToStep = (stepId) => {
    setSearchParams(stepId === 'resume' ? {} : { step: stepId }, { replace: true })
  }

  const handleResumeUpdated = (updatedResume) => {
    setResume(updatedResume)
    if (updatedResume?.jobPreference) {
      setLocalPreference({
        role: updatedResume.jobPreference.role || localPreference.role,
        experienceLevel:
          updatedResume.jobPreference.experienceLevel || localPreference.experienceLevel,
        recommendedSkills:
          updatedResume.jobPreference.recommendedSkills?.length > 0
            ? updatedResume.jobPreference.recommendedSkills
            : localPreference.recommendedSkills,
        selectedSkills:
          updatedResume.jobPreference.selectedSkills?.length > 0
            ? updatedResume.jobPreference.selectedSkills
            : localPreference.selectedSkills,
        updatedAt: updatedResume.jobPreference.updatedAt || localPreference.updatedAt,
      })
    }
  }

  const handleResumeDeleted = () => {
    setResume(null)
    setLocalPreference({
      role: '',
      experienceLevel: '0-2 years',
      recommendedSkills: [],
      selectedSkills: [],
      updatedAt: null,
    })
  }

  const handlePreferenceChange = (nextPreference) => {
    setLocalPreference(nextPreference)
    if (resume) {
      setResume((prev) => (prev ? { ...prev, jobPreference: nextPreference } : prev))
    }
  }

  const handleAnalysisComplete = (skillGapAnalysis) => {
    setResume((prev) => (prev ? { ...prev, skillGapAnalysis } : prev))
  }

  const handlePrepGenerated = (personalizedPrep) => {
    setResume((prev) => (prev ? { ...prev, personalizedPrep } : prev))
  }

  const completionMap = {
    resume: Boolean(resume),
    role: Boolean(localPreference?.role && localPreference?.selectedSkills?.length > 0),
    gap: Boolean(resume?.skillGapAnalysis?.analyzedAt),
    prep: Boolean(resume?.personalizedPrep?.questions?.length > 0),
  }

  return (
    <DashboardLayout>
      <div className="page">
        <BackLink />

        {/* Page Header */}
        <header className="mb-2 flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#82779F]">
            {t('resume.eyebrow')}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#454451] sm:text-4xl">
            {t('resume.title')}
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-[#777482]">
            {t('resume.subtitle')}
          </p>
        </header>

        {/* Sleek Horizontal Stepper */}
        <nav
          aria-label={t('resume.title')}
          className="mt-7 flex gap-2 overflow-x-auto border-b border-[#DED8E9] pb-4"
        >
          {STEP_IDS.map((step, idx) => {
            const Icon = step.icon
            const isActive = activeStep === step.id
            const isDone = completionMap[step.id]

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => goToStep(step.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`flex shrink-0 cursor-pointer items-center gap-3 rounded-full px-4 py-2 text-left transition-all duration-200 sm:flex-1 ${
                  isActive
                    ? 'bg-[#62577F] text-white shadow-[0_8px_20px_-8px_rgba(98,87,127,0.5)]'
                    : isDone
                      ? 'bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/15'
                      : 'bg-white/65 text-[#777482] hover:bg-white/90 hover:text-[#454451]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : isDone
                        ? 'bg-emerald-500/20 text-emerald-700'
                        : 'bg-[#F1EDF7] text-[#82779F]'
                  }`}
                >
                  {isDone && !isActive ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </span>

                <div className="min-w-0">
                  <span
                    className={`block text-[10px] font-semibold uppercase tracking-wider ${
                      isActive ? 'text-white/75' : 'text-[#A09BAA]'
                    }`}
                  >
                    {t('resume.stepLabel', { num: idx + 1 })}
                  </span>
                  <span className="block truncate text-sm font-semibold">
                    {t(`resume.steps.${step.id}`)}
                  </span>
                </div>
              </button>
            )
          })}
        </nav>

        {/* Active Step Content */}
        <div className="mt-7">
          {loading ? (
            <PageLoader label={t('resume.loadingWorkspace')} />
          ) : loadError ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5E0EF] bg-white px-6 py-12 text-center shadow-sm">
              <p className="text-sm font-medium text-rose-700">{loadError}</p>
              <button
                type="button"
                className="mt-4 rounded-xl border border-[#DCD5EA] bg-white px-5 py-2.5 text-sm font-semibold text-[#62577F] transition hover:bg-[#F1EDF7]"
                onClick={fetchMyResume}
              >
                {t('common.retry')}
              </button>
            </div>
          ) : activeStep === 'resume' ? (
            <ResumeUploadSection
              resume={resume}
              onResumeUpdated={handleResumeUpdated}
              onResumeDeleted={handleResumeDeleted}
              onNext={() => goToStep('role')}
            />
          ) : activeStep === 'role' ? (
            <JobPreferenceSection
              resume={resume}
              preference={localPreference}
              onPreferenceChange={handlePreferenceChange}
              onNext={() => goToStep('gap')}
            />
          ) : activeStep === 'gap' ? (
            <SkillGapSection
              resume={resume}
              preference={localPreference}
              analysis={resume?.skillGapAnalysis}
              onAnalysisComplete={handleAnalysisComplete}
              onGoToUpload={() => goToStep('resume')}
              onGoToRole={() => goToStep('role')}
              onNext={() => goToStep('prep')}
            />
          ) : (
            <PersonalizedPrepSection
              resume={resume}
              preference={localPreference}
              skillGap={resume?.skillGapAnalysis}
              prep={resume?.personalizedPrep}
              onPrepGenerated={handlePrepGenerated}
              onGoToUpload={() => goToStep('resume')}
              onGoToRole={() => goToStep('role')}
            />
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}

export default ResumePrep
