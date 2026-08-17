import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'

const requiredEnvVars = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

for (const [key, value] of Object.entries(requiredEnvVars)) {
  if (!value) {
    throw new Error(
      `Missing Firebase config value for "${key}". Did you create a .env.local file? See .env.example for the required variables.`,
    )
  }
}

export const firebaseApp = initializeApp(requiredEnvVars)

export const auth = getAuth(firebaseApp)
export const db = getFirestore(firebaseApp)

const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true'

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', {
    disableWarnings: true,
  })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

// App Check helps confirm requests come from this app, not a script or bot.
// It is a defense-in-depth layer only — Firestore Security Rules remain the
// primary access control and must never assume App Check has already
// filtered out bad requests.
//
// Dynamically imported (rather than a static top-of-file import) so the
// 'firebase/app-check' module — and the reCAPTCHA script it loads — are
// never fetched at all when no site key is configured, which is the case
// for every local/emulator session and for anyone who hasn't set up App
// Check yet. Requests made in the brief window before this resolves are
// simply unprotected by App Check for that one call; Security Rules still
// apply regardless.
const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_V3_SITE_KEY

if (recaptchaSiteKey && !useEmulators) {
  if (import.meta.env.DEV) {
    // Allows App Check to work from localhost during development.
    // See docs/FIREBASE_SETUP.md for how to register a debug token.
    ;(
      globalThis as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }
    ).FIREBASE_APPCHECK_DEBUG_TOKEN = true
  }

  void import('firebase/app-check').then(
    ({ initializeAppCheck, ReCaptchaV3Provider }) => {
      initializeAppCheck(firebaseApp, {
        provider: new ReCaptchaV3Provider(recaptchaSiteKey),
        isTokenAutoRefreshEnabled: true,
      })
    },
  )
}
