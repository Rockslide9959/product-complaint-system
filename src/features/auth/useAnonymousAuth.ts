import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth'
import { auth } from '@/config/firebase'

interface AnonymousAuthState {
  user: User | null
  isLoading: boolean
  error: string | null
}

function isAnonymousUser(user: User | null): user is User {
  return user !== null && user.isAnonymous
}

/**
 * Ensures the visitor has an anonymous Firebase Auth session before they can
 * submit a complaint. If they already have one (e.g. they refreshed the
 * page), it's reused — Firebase Auth persists the session in the browser,
 * so this does not create a new anonymous user on every visit.
 *
 * If the browser's current session belongs to a signed-in staff member
 * instead (e.g. the same browser was just used for the staff dashboard),
 * that session is intentionally replaced with a fresh anonymous one —
 * firestore.rules only lets anonymous sessions create complaints, and a
 * public complaint form should never operate under a staff identity.
 */
export function useAnonymousAuth(): AnonymousAuthState {
  const initialUser = isAnonymousUser(auth.currentUser) ? auth.currentUser : null
  const [user, setUser] = useState<User | null>(initialUser)
  const [isLoading, setIsLoading] = useState(!initialUser)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (isAnonymousUser(currentUser)) {
        setUser(currentUser)
        setIsLoading(false)
        return
      }

      signInAnonymously(auth).catch(() => {
        setError(
          'We could not start a secure session for your submission. Please check your connection and try again.',
        )
        setIsLoading(false)
      })
    })

    return unsubscribe
  }, [])

  return { user, isLoading, error }
}
