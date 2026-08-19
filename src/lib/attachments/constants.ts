/**
 * Single source of truth for supporting-evidence attachment limits. Every
 * place that checks a file size or type — the client UI, the Zod schema,
 * firestore.rules (values mirrored there since rules can't import this
 * file), and the Neon Function that issues presigned upload URLs — must
 * trace back to these constants instead of a locally repeated number.
 *
 * If you change a value here, also update:
 *  - the matching literals in firestore.rules (validAttachments())
 *  - neon-backend/functions/lib/constants.ts (separate deployable runtime,
 *    can't import this file directly — keep the two in sync by hand)
 */

const MB = 1024 * 1024

export const MAX_FILE_SIZE_BYTES = 10 * MB
export const MAX_COMBINED_SIZE_BYTES = 50 * MB

/**
 * Chosen so count alone guarantees the combined-size limit:
 * MAX_ATTACHMENT_COUNT * MAX_FILE_SIZE_BYTES == MAX_COMBINED_SIZE_BYTES.
 * That mathematical guarantee is deliberate — Firestore Security Rules
 * cannot sum an arbitrary-length list (there's no reduce/loop construct),
 * and an earlier version of firestore.rules that unrolled a manual sum
 * over up to 10 attachments blew past Firestore's real, hard 1000-
 * expression-per-request evaluation budget once a create actually
 * contained 5 fully-populated attachments. Capping the count instead of
 * summing sidesteps that limit entirely while still proving the combined
 * total server-side.
 */
export const MAX_ATTACHMENT_COUNT = 5

export const ALLOWED_ATTACHMENT_TYPES = [
  { extension: 'jpg', mimeType: 'image/jpeg' },
  { extension: 'jpeg', mimeType: 'image/jpeg' },
  { extension: 'png', mimeType: 'image/png' },
  { extension: 'webp', mimeType: 'image/webp' },
  { extension: 'pdf', mimeType: 'application/pdf' },
  { extension: 'doc', mimeType: 'application/msword' },
  {
    extension: 'docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
] as const

export type AllowedAttachmentExtension =
  (typeof ALLOWED_ATTACHMENT_TYPES)[number]['extension']

export const ALLOWED_EXTENSIONS: readonly AllowedAttachmentExtension[] =
  ALLOWED_ATTACHMENT_TYPES.map((t) => t.extension)

export const ALLOWED_MIME_TYPES: readonly string[] = Array.from(
  new Set(ALLOWED_ATTACHMENT_TYPES.map((t) => t.mimeType)),
)

/** Image types get an inline preview thumbnail; other allowed types get a file icon instead. */
export const IMAGE_MIME_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

export function extensionForMimeType(
  mimeType: string,
): AllowedAttachmentExtension | null {
  const match = ALLOWED_ATTACHMENT_TYPES.find((t) => t.mimeType === mimeType)
  return match?.extension ?? null
}

export function formatFileSize(bytes: number): string {
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / MB).toFixed(1)} MB`
}
