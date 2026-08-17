import { NavLink, Outlet } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import { auth } from '@/config/firebase'
import { branding } from '@/config/branding'
import { useStaffAuth } from './useStaffAuth'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-blue-50 text-brand-primary' : 'text-slate-600 hover:bg-slate-50'
  }`

export default function StaffLayout() {
  const { staffProfile } = useStaffAuth()

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <span className="text-base font-semibold text-slate-900">
              {branding.companyName}
            </span>
            <nav className="flex gap-1">
              <NavLink to="/staff/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/staff/settings" className={navLinkClass}>
                Settings
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {staffProfile && (
              <span className="hidden text-sm text-slate-600 sm:inline">
                {staffProfile.displayName}
              </span>
            )}
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 bg-slate-50">
        <Outlet />
      </main>
    </div>
  )
}
