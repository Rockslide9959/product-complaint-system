import { createContext } from 'react'
import type { User } from 'firebase/auth'
import type { StaffUser } from '@/schemas/staffUser.schema'

export type StaffAuthStatus = 'loading' | 'signed-out' | 'authorized'

export interface StaffAuthState {
  status: StaffAuthStatus
  firebaseUser: User | null
  staffProfile: StaffUser | null
  /** Set when a real (non-anonymous) account just got signed out for not being an approved, active staff member. */
  deniedReason: string | null
}

export const initialStaffAuthState: StaffAuthState = {
  status: 'loading',
  firebaseUser: null,
  staffProfile: null,
  deniedReason: null,
}

export const StaffAuthContext = createContext<StaffAuthState | undefined>(undefined)
