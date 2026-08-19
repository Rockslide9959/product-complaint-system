export class AttachmentsNotConfiguredError extends Error {
  constructor() {
    super(
      'Supporting evidence uploads are not available right now. You can still submit your complaint without attachments.',
    )
    this.name = 'AttachmentsNotConfiguredError'
  }
}

/**
 * The Neon Function base URL is deliberately not validated at app startup
 * (config/firebase.ts's required-env-vars pattern is NOT mirrored here) —
 * unlike Firebase, this app must keep working with zero attachments if
 * Neon Object Storage was never set up. This is only checked, and only
 * throws, at the moment someone actually tries to use the feature.
 */
export function getNeonFunctionsUrl(): string {
  const url = import.meta.env.VITE_NEON_FUNCTIONS_URL
  if (!url) throw new AttachmentsNotConfiguredError()
  return url.replace(/\/+$/, '')
}
