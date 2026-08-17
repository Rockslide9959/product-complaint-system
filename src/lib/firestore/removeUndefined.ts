/**
 * Firestore rejects `undefined` field values outright, and the customer
 * form's optional fields are left as `''` (blank) rather than undefined
 * (see schemas/shared.ts). This strips both cases so optional fields the
 * customer left blank are omitted from the document entirely instead of
 * being written as empty strings or literal undefined.
 */
export function removeUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Partial<T> = {}
  for (const key in obj) {
    const value = obj[key]
    if (value === undefined) continue
    if (typeof value === 'string' && value.trim() === '') continue
    result[key] = value
  }
  return result
}
