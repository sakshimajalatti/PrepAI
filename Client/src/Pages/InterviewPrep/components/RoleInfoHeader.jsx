import React from 'react'
import { BookOpen, Briefcase, Calendar, Clock } from 'lucide-react'
import { yearsLabel } from '../../../utils/helper'

/** Summary of the session at the top of the Q&A page. */
const RoleInfoHeader = ({ role, topicsToFocus, experience, questions, description, lastUpdated }) => {
  return (
    <div className="card p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:flex">
          <Briefcase className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{role}</h1>
          <p className="mt-1 text-slate-600">{topicsToFocus}</p>
          {description && <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-500">{description}</p>}

          <div className="mt-5 flex flex-wrap gap-2">
            <span className="badge bg-slate-100 text-slate-700">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {yearsLabel(experience)}
            </span>
            <span className="badge bg-brand-50 text-brand-700">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> {questions} Q&A
            </span>
            {lastUpdated && (
              <span className="badge bg-slate-100 text-slate-700">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Updated {lastUpdated}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default RoleInfoHeader
