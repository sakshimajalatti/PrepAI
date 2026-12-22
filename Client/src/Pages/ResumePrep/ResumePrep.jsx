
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

const STEPS = [
  { id: 'resume', label: 'Resume Upload', icon: FileText },
  { id: 'role', label: 'Job Role & Skills', icon: Briefcase },
  { id: 'gap', label: 'Skill Gap Analysis', icon: Target },
  { id: 'prep', label: 'Personalized Prep', icon: Sparkles },
]

const ResumePrep = () => {
  useDocumentTitle('Resume & Skill Prep')
  const [searchParams, setSearchParams] = useSearchParams()
  const rawStep = searchParams.get('step')
  const activeStep = STEPS.some((s) => s.id === rawStep) ? rawStep : 'resume'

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
      const message = err.response?.data?.message || 'Unable to load your resume workspace.'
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
        <div className="mb-2 flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#82779F]">
            Career preparation workspace
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#454451] sm:text-3xl">
            Resume & Skill Gap Prep
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-[#777482]">
            Upload your resume, match it against your target role with AI,
            close skill gaps, and practice personalized interview questions.
          </p>
        </div>

        {/* Step Navigation */}
        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, idx) => {
            const Icon = step.icon
            const isActive = activeStep === step.id
            const isDone = completionMap[step.id]

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => goToStep(step.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                  isActive
                    ? 'border-[#B9ADD6] bg-[#F8F6FC] ring-2 ring-[#E5DFF0]'
                    : 'border-[#E5E0EF] hover:border-[#C9BEDF]'
                }`}
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    isActive
                      ? 'bg-[#62577F] text-white'
                      : isDone
                        ? 'bg-[#E8F5ED] text-[#39845B]'
                        : 'bg-[#F1EDF7] text-[#82779F]'
                  }`}
                >
                  {isDone && !isActive ? (
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>

                <div className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#A09BAA]">
                    Step {idx + 1}
                  </span>
                  <span
                    className={`block truncate text-sm font-semibold ${
                      isActive ? 'text-[#62577F]' : 'text-[#454451]'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              </button>
            )
          })}
        </div>

        {/* Active Step Content */}
        <div className="mt-7">
          {loading ? (
            <PageLoader label="Loading resume workspace..." />
          ) : loadError ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5E0EF] bg-white px-6 py-12 text-center shadow-sm">
              <p className="text-sm font-medium text-rose-700">{loadError}</p>
              <button
                type="button"
                className="mt-4 rounded-xl border border-[#DCD5EA] bg-white px-5 py-2.5 text-sm font-semibold text-[#62577F] transition hover:bg-[#F1EDF7]"
                onClick={fetchMyResume}
              >
                Retry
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
