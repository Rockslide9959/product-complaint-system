/**
 * Mirrors src/lib/attachments/constants.ts. This function runs in a
 * separate deployable package from the React app (its own node_modules,
 * its own runtime), so it can't import that file directly — keep the two
 * in sync by hand if either changes.
 */

const MB = 1024 * 1024

export const MAX_FILE_SIZE_BYTES = 10 * MB
export const MAX_COMBINED_SIZE_BYTES = 50 * MB
// MAX_ATTACHMENT_COUNT * MAX_FILE_SIZE_BYTES == MAX_COMBINED_SIZE_BYTES — see
// src/lib/attachments/constants.ts for why that's deliberate.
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

export const ALLOWED_MIME_TYPES: readonly string[] = Array.from(
  new Set(ALLOWED_ATTACHMENT_TYPES.map((t) => t.mimeType)),
)

export function extensionForMimeType(
  mimeType: string,
): AllowedAttachmentExtension | null {
  const match = ALLOWED_ATTACHMENT_TYPES.find((t) => t.mimeType === mimeType)
  return match?.extension ?? null
}

export function isAllowedExtension(value: string): value is AllowedAttachmentExtension {
  return ALLOWED_ATTACHMENT_TYPES.some((t) => t.extension === value)
}
