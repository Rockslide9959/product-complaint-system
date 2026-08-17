import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useStaffAuth } from './useStaffAuth'

interface ProtectedRouteProps {
  children: ReactNode
}

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { status } = useStaffAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="flex min-h-full items-center justify-center py-24">
        <p className="text-sm text-slate-500">Checking your session…</p>
      </div>
    )
  }

  if (status === 'signed-out') {
    return <Navigate to="/staff/login" state={{ from: location }} replace />
  }

  return <>{children}</>
}
