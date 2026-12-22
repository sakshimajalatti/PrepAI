import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { FileText } from 'lucide-react'
import Logo from '../ui/Logo'
import ProfileInfoCard from '../Cards/ProfileInfoCard'

/** Top bar of the logged-in app. Fixed height (h-16) so the Drawer can sit right below it. */
const Navbar = () => {
  const { pathname } = useLocation()
  const isResumePrep = pathname.startsWith('/resume-prep')

  return (
    <header className="sticky top-0 z-40 h-16 w-full border-b border-slate-200 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Logo to="/dashboard" />
          <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">
            <Link
              to="/resume-prep"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                isResumePrep
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Resume Prep
            </Link>
          </nav>
        </div>
        <ProfileInfoCard />
      </div>
    </header>
  )
}

export default Navbar
