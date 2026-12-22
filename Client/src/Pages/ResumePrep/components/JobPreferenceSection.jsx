
import React, { useEffect, useMemo, useState } from 'react'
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
import { useTranslation } from '../../../i18n/useTranslation'
import { useDynamicTranslation } from '../../../i18n/useDynamicTranslation'
import TranslationStatusBanner from '../../../components/ui/TranslationStatusBanner'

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
  { value: 'Fresher (0 years)', labelKey: 'resume.role.expFresher' },
  { value: '0-2 years', labelKey: 'resume.role.exp0to2' },
  { value: '2-5 years', labelKey: 'resume.role.exp2to5' },
  { value: '5+ years', labelKey: 'resume.role.exp5plus' },
]

const CATEGORY_META = {
  technical: { labelKey: 'resume.role.catTechnical' },
  tool: { labelKey: 'resume.role.catTool' },
  concept: { labelKey: 'resume.role.catConcept' },
}

const IMPORTANCE_DOT = {
  essential: 'bg-emerald-500',
  important: 'bg-[#82779F]',
  'nice-to-have': 'bg-slate-400',
}

const JobPreferenceSection = ({
  resume,
  preference,
  onPreferenceChange,
  onNext,
}) => {
  const { t } = useTranslation()
  const [role, setRole] = useState(preference?.role || '')
  const [experienceLevel, setExperienceLevel] = useState(
    preference?.experienceLevel || '0-2 years'
  )
  const [recommendedSkills, setRecommendedSkills] = useState(
    preference?.recommendedSkills || []
  )
  const [selectedSkills, setSelectedSkills] = useState(
    preference?.selectedSkills || []
  )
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
      setError(t('resume.role.roleRequired'))
      return
    }

    setError('')
    setLoading(true)

    try {
      const res = await axiosInstance.post(
        API_PATHS.RESUME.RECOMMEND_SKILLS,
        {
          role: trimmedRole,
          experienceLevel,
        }
      )

      const nextRec = res.data?.recommendedSkills || []
      const nextSelected =
        res.data?.selectedSkills || nextRec.map((s) => s.name)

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

      toast.success(t('resume.role.recommendSuccess', { count: nextRec.length, role: trimmedRole }))
    } catch (err) {
      const message =
        err.response?.data?.message ||
        t('resume.role.recommendError')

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
      const exists = prev.some(
        (s) => s.toLowerCase() === name.toLowerCase()
      )

      return exists
        ? prev.filter((s) => s.toLowerCase() !== name.toLowerCase())
        : [...prev, name]
    })

    setDirty(true)
  }

  const handleAddCustomSkill = (e) => {
    e?.preventDefault()

    const cleaned = customSkill.trim()

    if (!cleaned) return

    if (cleaned.length > 80) {
      toast.error(t('resume.role.skillTooLong'))
      return
    }

    if (isSelected(cleaned)) {
      toast(t('resume.role.skillExists'))
      setCustomSkill('')
      return
    }

    setSelectedSkills((prev) => [...prev, cleaned])
    setCustomSkill('')
    setDirty(true)
  }

  const handleRemoveSkill = (name) => {
    setSelectedSkills((prev) =>
      prev.filter((s) => s.toLowerCase() !== name.toLowerCase())
    )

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

      await axiosInstance.put(
        API_PATHS.RESUME.JOB_PREFERENCE,
        payload
      )

      onPreferenceChange({
        role: payload.role,
        experienceLevel: payload.experienceLevel,
        recommendedSkills,
        selectedSkills,
        updatedAt: new Date().toISOString(),
      })

      setDirty(false)

      toast.success(
        resume
          ? t('resume.role.savedToast')
          : t('resume.role.sessionToast')
      )
    } catch (err) {
      const message =
        err.response?.data?.message ||
        t('resume.role.saveError')

      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const roleTexts = useMemo(() => {
    const list = []
    if (roleSummary) list.push(roleSummary)
    recommendedSkills.forEach((s) => {
      if (s?.reason) list.push(s.reason)
    })
    return list
  }, [roleSummary, recommendedSkills])

  const { tr, isTranslating, translationError, retry } = useDynamicTranslation(roleTexts)

  const groupedSkills = ['technical', 'tool', 'concept']
    .map((category) => ({
      category,
      meta: CATEGORY_META[category],
      items: recommendedSkills.filter(
        (s) => s.category === category
      ),
    }))
    .filter((group) => group.items.length > 0)

  const customOnlySkills = selectedSkills.filter(
    (name) =>
      !recommendedSkills.some(
        (r) => r.name.toLowerCase() === name.toLowerCase()
      )
  )

  return (
    <div className="space-y-6">

      {/* Target Job Role */}

      <form
        onSubmit={handleRecommendSkills}
        className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F0ECF7] text-[#82779F]">
            <Briefcase className="h-5 w-5" aria-hidden="true" />
          </span>

          <div>
            <h2 className="text-base font-semibold text-[#454451]">
              {t('resume.role.title')}
            </h2>

            <p className="mt-1 text-sm leading-relaxed text-[#777482]">
              {t('resume.role.subtitle')}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">

          <div className="md:col-span-2">
            <label
              htmlFor="target-role-input"
              className="mb-2 block text-xs font-semibold text-[#625F6B]"
            >
              {t('resume.role.desiredRole')}
            </label>

            <div className="rounded-xl border border-[#DCD8EB] bg-[#FAF9FC] px-4 py-3 transition-colors focus-within:border-[#82779F] focus-within:ring-2 focus-within:ring-[#EAE5F4]">
              <input
                id="target-role-input"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder={t('resume.role.desiredRolePlaceholder')}
                className="w-full bg-transparent text-sm text-[#454451] outline-none placeholder:text-[#AAA6B2]"
                maxLength={120}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="experience-level-select"
              className="mb-2 block text-xs font-semibold text-[#625F6B]"
            >
              {t('resume.role.experienceLevel')}
            </label>

            <div className="rounded-xl border border-[#DCD8EB] bg-[#FAF9FC] px-4 py-3 transition-colors focus-within:border-[#82779F] focus-within:ring-2 focus-within:ring-[#EAE5F4]">
              <select
                id="experience-level-select"
                value={experienceLevel}
                onChange={(e) => {
                  setExperienceLevel(e.target.value)
                  setDirty(true)
                }}
                className="w-full bg-transparent text-sm text-[#454451] outline-none"
              >
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <option key={lvl.value} value={lvl.value}>
                    {t(lvl.labelKey)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Popular Roles */}

        <div className="mt-5">
          <p className="mb-2.5 text-xs font-semibold text-[#777482]">
            {t('resume.role.popularRoles')}
          </p>

          <div className="flex flex-wrap gap-2">
            {ROLE_SUGGESTIONS.map((suggestion) => {
              const active =
                role.toLowerCase() === suggestion.toLowerCase()

              return (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setRole(suggestion)}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? 'border-[#82779F] bg-[#EAE5F4] text-[#62577F]'
                      : 'border-[#E5E0EF] bg-[#FAF9FC] text-[#777482] hover:border-[#B9B3D2] hover:bg-[#F0ECF7]'
                  }`}
                >
                  {suggestion}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-4 border-t border-[#EEEAF3] pt-5 sm:flex-row sm:items-center sm:justify-between">

          {!resume ? (
            <p className="text-xs leading-relaxed text-amber-700">
              {t('resume.role.uploadTip')}
            </p>
          ) : (
            <p className="text-xs text-[#777482]">
              {t('resume.role.adaptTip')}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#625D75] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#514C63] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            disabled={loading || !role.trim()}
          >
            {loading ? (
              <Spinner />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}

            {loading
              ? t('resume.role.generatingBtn')
              : recommendedSkills.length > 0
                ? t('resume.role.refreshBtn')
                : t('resume.role.getBtn')}
          </button>
        </div>
      </form>

      {/* Error */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <p className="flex-1">{error}</p>
        </div>
      )}

      {/* Loading Skeleton */}

      {loading && (
        <div
          className="animate-pulse space-y-4 rounded-2xl border border-[#E5E0EF] bg-white p-6"
          aria-hidden="true"
        >
          <div className="h-4 w-1/3 rounded bg-[#EAE5F4]" />

          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="h-8 w-24 rounded-full bg-[#F0ECF7]"
              />
            ))}
          </div>
        </div>
      )}

      {/* AI Recommended Skills */}

      {!loading && recommendedSkills.length > 0 && (
        <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm sm:p-6">
          <TranslationStatusBanner
            isTranslating={isTranslating}
            error={translationError}
            onRetry={retry}
            className="mb-4"
          />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F0ECF7] text-[#82779F]">
                  <Sparkles className="h-4 w-4" />
                </span>

                <h3 className="text-sm font-semibold text-[#454451]">
                  {t('resume.role.recommendedHeading', { role: preference?.role || role })}
                </h3>
              </div>

              {roleSummary && (
                <p className="mt-2 text-xs leading-relaxed text-[#777482]">
                  {tr(roleSummary)}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#777482]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {t('resume.role.essential')}
              </span>

              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#82779F]" />
                {t('resume.role.important')}
              </span>

              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                {t('resume.role.niceToHave')}
              </span>
            </div>
          </div>

          <p className="mt-4 text-xs text-[#9995A3]">
            {t('resume.role.clickTagTip')}
          </p>

          <div className="mt-6 space-y-6">
            {groupedSkills.map(({ category, meta, items }) => (
              <div key={category}>
                <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[#82779F]">
                  {t(meta.labelKey)}
                </p>

                <div className="flex flex-wrap gap-2">
                  {items.map((skill) => {
                    const active = isSelected(skill.name)

                    return (
                      <button
                        key={skill.name}
                        type="button"
                        onClick={() => toggleSkill(skill.name)}
                        title={skill.reason ? tr(skill.reason) : undefined}
                        aria-pressed={active}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-all ${
                          active
                            ? 'border-[#625D75] bg-[#625D75] text-white shadow-sm hover:bg-[#514C63]'
                            : 'border-[#E5E0EF] bg-[#FAF9FC] text-[#625F6B] hover:border-[#B9B3D2] hover:bg-[#F0ECF7] hover:text-[#62577F]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active
                              ? 'bg-white'
                              : IMPORTANCE_DOT[skill.importance] ||
                                'bg-slate-400'
                          }`}
                          aria-hidden="true"
                        />

                        {skill.name}

                        {active && (
                          <Check
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Custom Skills and Selected Skills */}

      <div className="rounded-2xl border border-[#E5E0EF] bg-white p-5 shadow-sm sm:p-6">

        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

          <div>
            <h3 className="text-sm font-semibold text-[#454451]">
              {t('resume.role.yourTargetSkills', { count: selectedSkills.length })}
            </h3>

            <p className="mt-1 text-xs leading-relaxed text-[#777482]">
              {t('resume.role.targetSkillsDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCD8EB] px-4 py-2.5 text-xs font-semibold text-[#62577F] transition-colors hover:bg-[#F0ECF7] disabled:cursor-not-allowed disabled:opacity-50"
              onClick={handleSavePreferences}
              disabled={saving || (!dirty && !selectedSkills.length)}
            >
              {saving ? (
                <Spinner className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}

              {saving
                ? t('common.saving')
                : dirty
                  ? t('common.saveChanges')
                  : t('common.saved')}
            </button>

            {onNext && (
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-xl bg-[#625D75] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#514C63] disabled:cursor-not-allowed disabled:opacity-50"
                onClick={async () => {
                  if (dirty) await handleSavePreferences()
                  onNext()
                }}
                disabled={selectedSkills.length === 0 || !resume}
              >
                {t('resume.role.analyzeGapBtn')}
              </button>
            )}
          </div>
        </div>

        {/* Add Custom Skill */}

        <form
          onSubmit={handleAddCustomSkill}
          className="mt-5 flex flex-col gap-2 sm:flex-row"
        >
          <div className="flex-1 rounded-xl border border-[#DCD8EB] bg-[#FAF9FC] px-4 py-3 transition-colors focus-within:border-[#82779F] focus-within:ring-2 focus-within:ring-[#EAE5F4]">
            <input
              type="text"
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              placeholder={t('resume.role.customSkillPlaceholder')}
              className="w-full bg-transparent text-sm text-[#454451] outline-none placeholder:text-[#AAA6B2]"
              maxLength={80}
            />
          </div>

          <button
            type="submit"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#DCD8EB] bg-[#F0ECF7] px-5 py-3 text-sm font-semibold text-[#62577F] transition-colors hover:bg-[#EAE5F4] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!customSkill.trim()}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('resume.role.addSkillBtn')}
          </button>
        </form>

        {/* Selected Skill Tags */}

        {selectedSkills.length > 0 ? (
          <div className="mt-5">
            <p className="mb-3 text-xs font-semibold text-[#777482]">
              {t('resume.role.selectedSkillsLabel')}
            </p>

            <div className="flex flex-wrap gap-2">
              {selectedSkills.map((name) => {
                const isCustom = customOnlySkills.includes(name)

                return (
                  <span
                    key={name}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                      isCustom
                        ? 'border-[#C9C0DF] bg-[#F0ECF7] text-[#62577F]'
                        : 'border-[#E5E0EF] bg-[#FAF9FC] text-[#625F6B]'
                    }`}
                  >
                    {name}

                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(name)}
                      aria-label={t('resume.role.removeSkillAria', { name })}
                      className="cursor-pointer rounded-full p-0.5 text-[#9995A3] transition-colors hover:bg-[#E5E0EF] hover:text-[#454451]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                )
              })}
            </div>
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-dashed border-[#DCD8EB] bg-[#FAF9FC] px-4 py-7 text-center text-xs leading-relaxed text-[#9995A3]">
            {t('resume.role.emptySkills')}
          </p>
        )}
      </div>
    </div>
  )
}

export default JobPreferenceSection
