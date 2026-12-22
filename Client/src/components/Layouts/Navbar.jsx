
import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { FileText, LayoutDashboard } from 'lucide-react'
import Logo from '../ui/Logo'
import ProfileInfoCard from '../Cards/ProfileInfoCard'

const Navbar = () => {
  const { pathname } = useLocation()

  const isDashboard = pathname === '/dashboard'
  const isResumePrep = pathname.startsWith('/resume-prep')

  return (
    <header className="sticky top-0 z-40 h-16 w-full border-b border-[#E5E0EF] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Logo to="/dashboard" />

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">

            <Link
              to="/dashboard"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                isDashboard
                  ? 'bg-[#EAE5F4] text-[#62577F]'
                  : 'text-[#777482] hover:bg-[#F1EDF7] hover:text-[#454451]'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              Dashboard
            </Link>

            <Link
              to="/resume-prep"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                isResumePrep
                  ? 'bg-[#EAE5F4] text-[#62577F]'
                  : 'text-[#777482] hover:bg-[#F1EDF7] hover:text-[#454451]'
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
