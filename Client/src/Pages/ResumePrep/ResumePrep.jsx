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
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Resume & Skill Gap Prep
          </h1>
          <p className="text-sm text-slate-500">
            Upload your resume, match it against your target role with AI, close skill gaps, and practice personalized interview questions.
          </p>
        </div>

        {/* Step Navigation */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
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
                className={`card flex items-center gap-3 p-3.5 text-left transition-all cursor-pointer ${
                  isActive
                    ? 'border-brand-400 bg-brand-50/40 ring-1 ring-brand-200'
                    : 'hover:border-slate-300'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    isActive
                      ? 'bg-brand-600 text-white'
                      : isDone
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isDone && !isActive ? (
                    <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    Step {idx + 1}
                  </span>
                  <span
                    className={`block truncate text-xs font-semibold sm:text-sm ${
                      isActive ? 'text-brand-800' : 'text-slate-800'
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
        <div className="mt-6">
          {loading ? (
            <PageLoader label="Loading resume workspace..." />
          ) : loadError ? (
            <div className="card flex flex-col items-center justify-center px-6 py-12 text-center">
              <p className="text-sm font-medium text-rose-700">{loadError}</p>
              <button type="button" className="btn-secondary mt-4" onClick={fetchMyResume}>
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
