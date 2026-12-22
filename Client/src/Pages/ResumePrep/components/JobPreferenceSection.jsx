import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  AlertCircle,
  Briefcase,
  Check,
  Plus,
  Save,
  Sparkles,
  X,
} from 'lucide-react'
import axiosInstance from '../../../utils/axiosInstance'
import { API_PATHS } from '../../../utils/apiPath'
import Spinner from '../../../components/ui/Spinner'

// Input convenience shortcuts only — all skill recommendations come from live AI.
const ROLE_SUGGESTIONS = [
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Data Scientist',
  'Machine Learning Engineer',
  'DevOps Engineer',
  'Cloud Engineer',
  'Product Manager',
]

const EXPERIENCE_LEVELS = [
  { value: 'Fresher (0 years)', label: 'Fresher (0 yrs)' },
  { value: '0-2 years', label: '0–2 years' },
  { value: '2-5 years', label: '2–5 years' },
  { value: '5+ years', label: '5+ years' },
]

const CATEGORY_META = {
  technical: { label: 'Technical Skills', badge: 'bg-brand-50 text-brand-700 border-brand-200' },
  tool: { label: 'Tools & Technologies', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  concept: { label: 'Core Concepts', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
}

const IMPORTANCE_DOT = {
  essential: 'bg-emerald-500',
  important: 'bg-brand-500',
  'nice-to-have': 'bg-slate-400',
}

const JobPreferenceSection = ({
  resume,
  preference,
  onPreferenceChange,
  onNext,
}) => {
  const [role, setRole] = useState(preference?.role || '')
  const [experienceLevel, setExperienceLevel] = useState(preference?.experienceLevel || '0-2 years')
  const [recommendedSkills, setRecommendedSkills] = useState(preference?.recommendedSkills || [])
  const [selectedSkills, setSelectedSkills] = useState(preference?.selectedSkills || [])
  const [roleSummary, setRoleSummary] = useState('')
  const [customSkill, setCustomSkill] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    setRole(preference?.role || '')
    setExperienceLevel(preference?.experienceLevel || '0-2 years')
    setRecommendedSkills(preference?.recommendedSkills || [])
    setSelectedSkills(preference?.selectedSkills || [])
    setDirty(false)
  }, [preference])

  const handleRecommendSkills = async (e) => {
    e?.preventDefault()
    const trimmedRole = role.trim()
    if (!trimmedRole) {
      setError('Please enter or select your desired job role.')
      return
    }

    setError('')
    setLoading(true)
    try {
      const res = await axiosInstance.post(API_PATHS.RESUME.RECOMMEND_SKILLS, {
        role: trimmedRole,
        experienceLevel,
      })
      const nextRec = res.data?.recommendedSkills || []
      const nextSelected = res.data?.selectedSkills || nextRec.map((s) => s.name)
      setRecommendedSkills(nextRec)
      setSelectedSkills(nextSelected)
      setRoleSummary(res.data?.summary || '')
      setDirty(false)
      onPreferenceChange({
        role: trimmedRole,
        experienceLevel,
        recommendedSkills: nextRec,
        selectedSkills: nextSelected,
        updatedAt: new Date().toISOString(),
      })
      toast.success(`Recommended ${nextRec.length} skills for ${trimmedRole}`)
    } catch (err) {
      const message =
        err.response?.data?.message || 'Could not generate skill recommendations. Please try again.'
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  const isSelected = (name) =>
    selectedSkills.some((s) => s.toLowerCase() === name.toLowerCase())

  const toggleSkill = (name) => {
    setSelectedSkills((prev) => {
      const exists = prev.some((s) => s.toLowerCase() === name.toLowerCase())
      return exists ? prev.filter((s) => s.toLowerCase() !== name.toLowerCase()) : [...prev, name]
    })
    setDirty(true)
  }

  const handleAddCustomSkill = (e) => {
    e?.preventDefault()
    const cleaned = customSkill.trim()
    if (!cleaned) return
    if (cleaned.length > 80) {
      toast.error('Skill name must be 80 characters or fewer.')
      return
    }
    if (isSelected(cleaned)) {
      toast('That skill is already in your list.')
      setCustomSkill('')
      return
    }
    setSelectedSkills((prev) => [...prev, cleaned])
    setCustomSkill('')
    setDirty(true)
  }

  const handleRemoveSkill = (name) => {
    setSelectedSkills((prev) => prev.filter((s) => s.toLowerCase() !== name.toLowerCase()))
    setDirty(true)
  }

  const handleSavePreferences = async () => {
    setSaving(true)
    setError('')
    try {
      const payload = {
        role: role.trim(),
        experienceLevel,
        selectedSkills,
      }
      await axiosInstance.put(API_PATHS.RESUME.JOB_PREFERENCE, payload)
      onPreferenceChange({
        role: payload.role,
        experienceLevel: payload.experienceLevel,
        recommendedSkills,
        selectedSkills,
        updatedAt: new Date().toISOString(),
      })
      setDirty(false)
      toast.success(resume ? 'Job preferences & skills saved.' : 'Skills updated for this session.')
    } catch (err) {
      const message = err.response?.data?.message || 'Failed to save skill preferences.'
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const groupedSkills = ['technical', 'tool', 'concept']
    .map((category) => ({
      category,
      meta: CATEGORY_META[category],
      items: recommendedSkills.filter((s) => s.category === category),
    }))
    .filter((group) => group.items.length > 0)

  const customOnlySkills = selectedSkills.filter(
    (name) => !recommendedSkills.some((r) => r.name.toLowerCase() === name.toLowerCase())
  )

  return (
    <div className="space-y-6">
      {/* Role Selector Form */}
      <form onSubmit={handleRecommendSkills} className="card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <Briefcase className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Target Job Role</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Choose or enter your desired role. AI will recommend the core technical skills, tools, and concepts employers expect.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label htmlFor="target-role-input" className="mb-1.5 block text-xs font-medium text-slate-700">
              Desired job role
            </label>
            <div className="field">
              <input
                id="target-role-input"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Senior Backend Engineer, React Developer..."
                className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                maxLength={120}
              />
            </div>
          </div>

          <div>
            <label htmlFor="experience-level-select" className="mb-1.5 block text-xs font-medium text-slate-700">
              Experience level
            </label>
            <div className="field">
              <select
                id="experience-level-select"
                value={experienceLevel}
                onChange={(e) => {
                  setExperienceLevel(e.target.value)
                  setDirty(true)
                }}
                className="w-full bg-transparent text-sm text-slate-900 outline-none"
              >
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <option key={lvl.value} value={lvl.value}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Quick-select role shortcuts */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Popular:</span>
          {ROLE_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setRole(suggestion)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                role.toLowerCase() === suggestion.toLowerCase()
                  ? 'border-brand-300 bg-brand-50 text-brand-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white'
              }`}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          {!resume ? (
            <p className="text-xs text-amber-700">
              Tip: upload your resume in Step 1 to save your preferences and run skill gap analysis.
            </p>
          ) : (
            <span className="text-xs text-slate-500">
              AI recommendations adapt live to your selected role and level.
            </span>
          )}
          <button type="submit" className="btn-primary" disabled={loading || !role.trim()}>
            {loading ? <Spinner /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
            {loading ? 'Generating recommendations...' : recommendedSkills.length > 0 ? 'Refresh AI Skills' : 'Get AI Skill Recommendations'}
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="flex-1">{error}</p>
        </div>
      )}

      {/* AI Recommended Skills */}
      {loading && (
        <div className="card space-y-4 p-6 animate-pulse" aria-hidden="true">
          <div className="h-4 w-1/3 rounded bg-slate-200" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="h-8 w-24 rounded-full bg-slate-100" />
            ))}
          </div>
        </div>
      )}

      {!loading && recommendedSkills.length > 0 && (
        <div className="card p-5 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Recommended Skills for {preference?.role || role}
              </h3>
              {roleSummary && <p className="mt-0.5 text-xs text-slate-500">{roleSummary}</p>}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Essential
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-brand-500" /> Important
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-slate-400" /> Nice-to-have
              </span>
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-500">
            Click any tag to select or remove it from your target skill profile.
          </p>

          <div className="mt-5 space-y-5">
            {groupedSkills.map(({ category, meta, items }) => (
              <div key={category}>
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {meta.label}
                </p>
                <div className="flex flex-wrap gap-2">
                  {items.map((skill) => {
                    const active = isSelected(skill.name)
                    return (
                      <button
                        key={skill.name}
                        type="button"
                        onClick={() => toggleSkill(skill.name)}
                        title={skill.reason || undefined}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                          active
                            ? 'border-brand-600 bg-brand-600 text-white shadow-sm hover:bg-brand-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50/40'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? 'bg-white/90' : IMPORTANCE_DOT[skill.importance] || 'bg-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        {skill.name}
                        {active && <Check className="h-3 w-3" aria-hidden="true" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Custom Skill Input & Active Selected Skills */}
      <div className="card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Your Target Skills ({selectedSkills.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Add custom skills or remove tags you do not want to evaluate against your resume.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn-secondary px-3 py-2 text-xs"
              onClick={handleSavePreferences}
              disabled={saving || (!dirty && !selectedSkills.length)}
            >
              {saving ? <Spinner className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
              {saving ? 'Saving...' : dirty ? 'Save Changes' : 'Saved'}
            </button>
            {onNext && (
              <button
                type="button"
                className="btn-primary px-3 py-2 text-xs"
                onClick={async () => {
                  if (dirty) await handleSavePreferences()
                  onNext()
                }}
                disabled={selectedSkills.length === 0 || !resume}
              >
                Analyze Skill Gap
              </button>
            )}
          </div>
        </div>

        {/* Add custom skill input */}
        <form onSubmit={handleAddCustomSkill} className="mt-4 flex gap-2">
          <div className="field flex-1">
            <input
              type="text"
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              placeholder="Add a custom skill (e.g. GraphQL, Kubernetes, System Design)..."
              className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              maxLength={80}
            />
          </div>
          <button
            type="submit"
            className="btn-secondary shrink-0"
            disabled={!customSkill.trim()}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </button>
        </form>

        {/* Active tags */}
        {selectedSkills.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {selectedSkills.map((name) => {
              const isCustom = customOnlySkills.includes(name)
              return (
                <span
                  key={name}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                    isCustom
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {name}
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(name)}
                    aria-label={`Remove ${name}`}
                    className="rounded-full p-0.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              )
            })}
          </div>
        ) : (
          <p className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center text-xs text-slate-500">
            No skills selected yet. Enter a job role above and click &ldquo;Get AI Skill Recommendations&rdquo;, or add skills manually.
          </p>
        )}
      </div>
    </div>
  )
}

export default JobPreferenceSection
