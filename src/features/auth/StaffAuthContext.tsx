import { useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from '@/config/firebase'
import { fetchStaffUser } from '@/lib/firestore/staffUsers'
import {
  StaffAuthContext,
  initialStaffAuthState,
  type StaffAuthState,
} from './staffAuthContextCore'

export function StaffAuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StaffAuthState>(initialStaffAuthState)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user || user.isAnonymous) {
        setState((prev) => ({
          status: 'signed-out',
          firebaseUser: null,
          staffProfile: null,
          deniedReason: prev.deniedReason,
        }))
        return
      }

      setState({
        status: 'loading',
        firebaseUser: user,
        staffProfile: null,
        deniedReason: null,
      })

      fetchStaffUser(user.uid)
        .then((profile) => {
          if (profile && profile.active) {
            setState({
              status: 'authorized',
              firebaseUser: user,
              staffProfile: profile,
              deniedReason: null,
            })
          } else {
            setState((prev) => ({
              ...prev,
              deniedReason:
                'This account is not an approved, active staff account. Contact your administrator.',
            }))
            void signOut(auth)
          }
        })
        .catch(() => {
          setState((prev) => ({
            ...prev,
            deniedReason:
              'We could not verify staff access. Please try signing in again.',
          }))
          void signOut(auth)
        })
    })

    return unsubscribe
  }, [])

  return <StaffAuthContext.Provider value={state}>{children}</StaffAuthContext.Provider>
}
