import type { AllowedAttachmentExtension } from './constants'

/**
 * Mirrors src/lib/attachments/fileSignature.ts (kept in sync by hand — see
 * that file's header comment for why it can't just be imported here). This
 * copy is what actually gates whether an uploaded object is trusted: the
 * client-side copy is convenience-only, this one runs after a ranged read
 * of the real bytes Neon Object Storage received (see confirmUpload in
 * attachments.ts) and is what decides whether the object is kept or
 * deleted.
 */

function bytesStartWith(bytes: Uint8Array, prefix: number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false
  return prefix.every((value, i) => bytes[offset + i] === value)
}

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
    bytesStartWith(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
    bytesStartWith(bytes, [0x50, 0x4b, 0x05, 0x06])
  )
}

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
        bytesStartWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
        bytesStartWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
      )
    case 'pdf':
      return bytesStartWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])
    case 'doc':
      return bytesStartWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
    case 'docx':
      return isZipArchive(bytes) && looksLikeWordOpenXmlPackage(bytes)
  }
}

export const SIGNATURE_CHECK_BYTE_LENGTH = 8192
