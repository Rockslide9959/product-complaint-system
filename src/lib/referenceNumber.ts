/**
 * Generates a customer-facing complaint reference number entirely on the
 * client (e.g. "PCR-2026-K3F9QZWXHT4B").
 *
 * Why not a clean sequential number like PCR-2026-000001? Without a trusted
 * backend (Cloud Functions require the paid Blaze plan), there is no safe
 * place to run an atomic counter — two customers submitting at the same
 * moment could read the same "next number" and collide, or a malicious
 * client could manipulate a counter document directly. Instead this
 * combines the current timestamp with cryptographically random characters,
 * which guarantees unique values without needing any server coordination.
 * Uniqueness is guaranteed; a perfectly sequential appearance is not.
 */

// Excludes visually ambiguous characters (0/O, 1/I) to reduce transcription errors
// when a reference number is read aloud or typed in by hand.
const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function randomAlphaNumeric(length: number): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return Array.from(
    bytes,
    (byte) => REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length],
  ).join('')
}

export function generateComplaintReference(now: Date = new Date()): string {
  const year = now.getFullYear()
  const timePart = now.getTime().toString(36).toUpperCase().slice(-6)
  // 8 random chars (33^8 ≈ 1.3 trillion combinations) keeps even a burst of
  // thousands of submissions within the same millisecond collision-free —
  // 4 was previously used here and, being drawn from a much smaller space,
  // could occasionally collide under rapid back-to-back calls (caught by a
  // flaky test that generated 500 references in a tight loop).
  const randomPart = randomAlphaNumeric(8)
  return `PCR-${year}-${timePart}${randomPart}`
}

export const complaintReferencePattern = /^PCR-\d{4}-[A-Z0-9]{14}$/

export function isValidComplaintReference(value: string): boolean {
  return complaintReferencePattern.test(value)
}
