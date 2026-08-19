import { defineConfig } from '@neon/config/v1'

// Provisions the one piece of trusted backend this app has: a private
// object-storage bucket for complaint evidence files, and the single Neon
// Function that's allowed to mint presigned URLs into it. Run `neon deploy`
// from this directory after `neon link` to provision/update both.
//
// Neon Object Storage is beta and, as of this writing, only available in
// the aws-us-east-2 region — see README.md's "Neon Object Storage setup"
// section for the full walkthrough and the manual dashboard steps that
// can't be expressed in this file.
export default defineConfig({
  // Both Object Storage and Functions are beta ("Preview") services in
  // @neon/config's schema, which is why they're nested under `preview`
  // rather than being top-level keys.
  preview: {
    buckets: {
      // Private: every read and write requires a Neon credential or a
      // presigned URL minted by the attachments function below. Never
      // public — evidence photos/documents may contain personal data.
      'complaint-evidence': { access: 'private' },
    },
    functions: {
      attachments: {
        name: 'complaint attachments',
        source: './functions/attachments.ts',
        // Neither value here is secret (same status as the VITE_FIREBASE_*
        // values in the main app's .env.example) — both just identify
        // *which* Firebase project and origins this function trusts, so
        // they're declared here rather than passed as one-off `neon
        // functions deploy --env` flags that would need re-typing (and
        // could be forgotten) on every future deploy.
        env: {
          FIREBASE_PROJECT_ID: 'complaint-form-e5523',
          ALLOWED_ORIGINS: 'https://complaint-form-e5523.web.app,http://localhost:5173',
        },
      },
    },
  },
})
