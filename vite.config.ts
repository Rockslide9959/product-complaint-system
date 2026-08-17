import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    // The remaining large chunk after route-based code-splitting (see
    // router.tsx) is the core vendor bundle: React, React Router, the
    // Firebase SDK, Zod, and React Hook Form. It's needed on first load
    // regardless of route, so splitting it further wouldn't reduce what a
    // new visitor downloads — it would just move the same bytes into more
    // requests. Firebase Hosting serves it with an immutable, year-long
    // cache header (see firebase.json), so it's fetched once per browser,
    // not on every visit. 1000 kB keeps a real ceiling in place (still
    // comfortably above today's ~900 kB / ~270 kB gzipped) without Vite's
    // default 500 kB threshold flagging an already-considered trade-off.
    chunkSizeWarningLimit: 1000,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
    passWithNoTests: true,
    // Fixed dummy values so `npm test` never depends on .env.local (which
    // is gitignored and won't exist on a fresh clone or in CI). Nothing
    // here ever talks to a real network — src/config/firebase.ts only
    // needs these to be present and non-empty.
    env: {
      VITE_FIREBASE_API_KEY: 'test-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'localhost',
      VITE_FIREBASE_PROJECT_ID: 'demo-complaint-form-test',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
      VITE_FIREBASE_APP_ID: '1:000000000000:web:0000000000000000000000',
      VITE_USE_FIREBASE_EMULATORS: 'true',
    },
  },
})
