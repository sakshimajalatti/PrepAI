import React from 'react'
import { BookOpen, Briefcase, Calendar, Clock } from 'lucide-react'
import { formatYears, useTranslation } from '../../../i18n/useTranslation'

/** Summary of the session at the top of the Q&A page. */
const RoleInfoHeader = ({ role, topicsToFocus, experience, questions, description, lastUpdated }) => {
  const { t } = useTranslation()
  return (
    <header className="border-b border-[#DED8E9] pb-6">
      <div className="flex items-start gap-4">
        <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#454451] to-[#62577F] text-white shadow-[0_8px_20px_-8px_rgba(98,87,127,0.45)] sm:flex">
          <Briefcase className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight text-[#454451] sm:text-4xl">{role}</h1>
          <p className="mt-1.5 text-sm text-[#777482] sm:text-base">{topicsToFocus}</p>
          {description && <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#625F6B]">{description}</p>}

          <div className="mt-5 flex flex-wrap gap-2">
            <span className="badge bg-white/80 text-[#62577F] ring-1 ring-[#E5E0EF]">
              <Clock className="h-3.5 w-3.5 text-[#82779F]" aria-hidden="true" /> {formatYears(t, experience)}
            </span>
            <span className="badge bg-[#EAE5F4] text-[#62577F]">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> {t('dashboard.qaBadge', { count: questions })}
            </span>
            {lastUpdated && (
              <span className="badge bg-white/80 text-[#777482] ring-1 ring-[#E5E0EF]">
                <Calendar className="h-3.5 w-3.5 text-[#82779F]" aria-hidden="true" /> {t('common.updated', { date: lastUpdated })}
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

export default RoleInfoHeader
