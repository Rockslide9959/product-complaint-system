/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string
  readonly VITE_FIREBASE_AUTH_DOMAIN: string
  readonly VITE_FIREBASE_PROJECT_ID: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string
  readonly VITE_FIREBASE_APP_ID: string
  readonly VITE_RECAPTCHA_V3_SITE_KEY?: string
  readonly VITE_USE_FIREBASE_EMULATORS?: string
  /** Base URL of the deployed Neon Function that handles attachment uploads/downloads. See README.md. */
  readonly VITE_NEON_FUNCTIONS_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
