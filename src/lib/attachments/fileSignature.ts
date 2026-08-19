import type { AllowedAttachmentExtension } from './constants'

/**
 * Magic-byte signature checks, kept dependency-free and operating on a raw
 * Uint8Array so the exact same logic runs both client-side (convenience
 * check on the selected File, see validation.ts) and server-side (the Neon
 * Function re-reads the first bytes of the object it just received a
 * presigned upload for and runs this same check before trusting it — see
 * neon-backend/functions/lib/fileSignature.ts, kept in sync with this file
 * by hand since the two run in separate deployable packages).
 *
 * A few thousand bytes is enough for every signature here, including the
 * .docx check, which only needs to find the [Content_Types].xml entry that
 * real Open XML writers (Word, LibreOffice) place first in the archive.
 */

function bytesStartWith(bytes: Uint8Array, prefix: number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false
  return prefix.every((value, i) => bytes[offset + i] === value)
}

/** Interprets bytes as Latin-1 (1 byte = 1 char code) so ASCII substrings can be searched for in binary data without UTF-8 decode errors. */
function toLatin1String(bytes: Uint8Array): string {
  let result = ''
  const chunkSize = 4096
  for (let i = 0; i < bytes.length; i += chunkSize) {
    result += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return result
}

function isZipArchive(bytes: Uint8Array): boolean {
  return (
    bytesStartWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || // local file header
    bytesStartWith(bytes, [0x50, 0x4b, 0x05, 0x06]) // empty archive
  )
}

/**
 * Not a full ZIP central-directory parse (that would need the end of the
 * file, not just the first bytes), but confirms the archive isn't just any
 * ZIP — entry names appear as plain ASCII in local file headers, so a real
 * Open XML Word package reveals itself within the first few KB.
 */
function looksLikeWordOpenXmlPackage(bytes: Uint8Array): boolean {
  const text = toLatin1String(bytes)
  return text.includes('[Content_Types].xml') && text.includes('word/')
}

export function matchesFileSignature(
  bytes: Uint8Array,
  extension: AllowedAttachmentExtension,
): boolean {
  switch (extension) {
    case 'jpg':
    case 'jpeg':
      return bytesStartWith(bytes, [0xff, 0xd8, 0xff])
    case 'png':
      return bytesStartWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    case 'webp':
      return (
        bytesStartWith(bytes, [0x52, 0x49, 0x46, 0x46]) && // "RIFF"
        bytesStartWith(bytes, [0x57, 0x45, 0x42, 0x50], 8) // "WEBP"
      )
    case 'pdf':
      return bytesStartWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]) // "%PDF-"
    case 'doc':
      // OLE Compound File header — shared by legacy .doc/.xls/.ppt. Firm
      // enough to catch non-Word files disguised with a .doc extension.
      return bytesStartWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
    case 'docx':
      return isZipArchive(bytes) && looksLikeWordOpenXmlPackage(bytes)
  }
}

/** Bytes needed for a reliable signature check across all supported types. */
export const SIGNATURE_CHECK_BYTE_LENGTH = 8192
