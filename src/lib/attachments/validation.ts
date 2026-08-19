import {
  ALLOWED_ATTACHMENT_TYPES,
  ALLOWED_EXTENSIONS,
  MAX_ATTACHMENT_COUNT,
  MAX_COMBINED_SIZE_BYTES,
  MAX_FILE_SIZE_BYTES,
  formatFileSize,
  type AllowedAttachmentExtension,
} from './constants'
import { matchesFileSignature, SIGNATURE_CHECK_BYTE_LENGTH } from './fileSignature'

export interface FileValidationResult {
  valid: boolean
  error: string | null
  extension: AllowedAttachmentExtension | null
}

function extensionFromFileName(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.')
  return dotIndex === -1 ? '' : fileName.slice(dotIndex + 1).toLowerCase()
}

/**
 * Validates a single file against the same rules the Neon Function enforces
 * server-side (see neon-backend/functions/lib/validation.ts). This is a
 * convenience check only — it lets the user fix a mistake before waiting on
 * an upload, but the server never trusts it and re-validates independently.
 */
export async function validateAttachmentFile(file: File): Promise<FileValidationResult> {
  if (file.size === 0) {
    return { valid: false, error: 'The selected file is empty.', extension: null }
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `${file.name} exceeds the ${formatFileSize(MAX_FILE_SIZE_BYTES)} file limit.`,
      extension: null,
    }
  }

  const extension = extensionFromFileName(file.name)
  if (!ALLOWED_EXTENSIONS.includes(extension as AllowedAttachmentExtension)) {
    return { valid: false, error: 'This file type is not supported.', extension: null }
  }
  const typedExtension = extension as AllowedAttachmentExtension

  const expectedMimeTypes: string[] = ALLOWED_ATTACHMENT_TYPES.filter(
    (t) => t.extension === typedExtension,
  ).map((t) => t.mimeType)
  // Some browsers report an empty MIME type for less common extensions
  // (e.g. .docx on older Windows file-type registrations) — only treat a
  // *present* but wrong MIME type as a mismatch, not a missing one, since
  // the signature check below is the real authority either way.
  if (file.type && !expectedMimeTypes.includes(file.type)) {
    return { valid: false, error: 'This file type is not supported.', extension: null }
  }

  const headBytes = new Uint8Array(
    await file.slice(0, SIGNATURE_CHECK_BYTE_LENGTH).arrayBuffer(),
  )
  if (!matchesFileSignature(headBytes, typedExtension)) {
    return {
      valid: false,
      error: 'The file contents do not match the selected file type.',
      extension: null,
    }
  }

  return { valid: true, error: null, extension: typedExtension }
}

export interface CombinedSizeCheck {
  valid: boolean
  error: string | null
}

export function validateCombinedSize(totalBytes: number): CombinedSizeCheck {
  if (totalBytes > MAX_COMBINED_SIZE_BYTES) {
    return {
      valid: false,
      error: `The combined attachment size cannot exceed ${formatFileSize(MAX_COMBINED_SIZE_BYTES)}.`,
    }
  }
  return { valid: true, error: null }
}

export function validateAttachmentCount(count: number): CombinedSizeCheck {
  if (count > MAX_ATTACHMENT_COUNT) {
    return {
      valid: false,
      error: `You can attach up to ${MAX_ATTACHMENT_COUNT} files.`,
    }
  }
  return { valid: true, error: null }
}
