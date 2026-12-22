
import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { FileText, LayoutDashboard } from 'lucide-react'
import Logo from '../ui/Logo'
import ProfileInfoCard from '../Cards/ProfileInfoCard'
import WebsiteLanguageSelector from '../ui/WebsiteLanguageSelector'
import { useTranslation } from '../../i18n/useTranslation'

const Navbar = () => {
  const { pathname } = useLocation()
  const { t } = useTranslation()

  const isDashboard = pathname === '/dashboard'
  const isResumePrep = pathname.startsWith('/resume-prep')

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E5E0EF]/80 bg-white/75 backdrop-blur-xl shadow-[0_4px_24px_-16px_rgba(98,87,127,0.2)]">
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand */}
        <div className="flex items-center">
          <Logo to="/dashboard" />
        </div>

        {/* Center: Primary Navigation */}
        <nav
          className="hidden items-center justify-center sm:flex"
          aria-label={t('nav.primaryAria')}
        >
          <div className="inline-flex items-center gap-1 rounded-full border border-[#E5E0EF] bg-[#F4F1FA]/80 p-1 shadow-2xs backdrop-blur-md">
            <Link
              to="/dashboard"
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200 ${
                isDashboard
                  ? 'bg-[#EAE5F4] text-[#62577F] shadow-2xs'
                  : 'text-[#777482] hover:bg-white/70 hover:text-[#454451]'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              {t('nav.dashboard')}
            </Link>

            <Link
              to="/resume-prep"
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200 ${
                isResumePrep
                  ? 'bg-[#EAE5F4] text-[#62577F] shadow-2xs'
                  : 'text-[#777482] hover:bg-white/70 hover:text-[#454451]'
              }`}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {t('nav.resumePrep')}
            </Link>
          </div>
        </nav>

        {/* Right: Language & Profile */}
        <div className="flex items-center justify-end gap-2 sm:gap-3">
          <WebsiteLanguageSelector variant="navbar" />
          <ProfileInfoCard />
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        className="flex items-center justify-center gap-2 border-t border-[#E5E0EF]/70 px-4 py-2 sm:hidden"
        aria-label={t('nav.primaryAria')}
      >
        <Link
          to="/dashboard"
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
            isDashboard
              ? 'bg-[#EAE5F4] text-[#62577F] shadow-2xs'
              : 'bg-white/60 text-[#777482]'
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
          {t('nav.dashboard')}
        </Link>
        <Link
          to="/resume-prep"
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
            isResumePrep
              ? 'bg-[#EAE5F4] text-[#62577F] shadow-2xs'
              : 'bg-white/60 text-[#777482]'
          }`}
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          {t('nav.resumePrep')}
        </Link>
      </nav>
    </header>
  )
}

export default Navbar
