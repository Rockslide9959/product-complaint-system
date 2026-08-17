import { useContext } from 'react'
import { StaffAuthContext, type StaffAuthState } from './staffAuthContextCore'

export function useStaffAuth(): StaffAuthState {
  const context = useContext(StaffAuthContext)
  if (!context) {
    throw new Error('useStaffAuth must be used within a StaffAuthProvider')
  }
  return context
}
