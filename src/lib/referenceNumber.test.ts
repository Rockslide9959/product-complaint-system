import { describe, expect, it } from 'vitest'
import { generateComplaintReference, isValidComplaintReference } from './referenceNumber'

describe('generateComplaintReference', () => {
  it('produces a reference matching the expected pattern', () => {
    const reference = generateComplaintReference(new Date('2026-03-01'))
    expect(reference).toMatch(/^PCR-2026-[A-Z0-9]{14}$/)
    expect(isValidComplaintReference(reference)).toBe(true)
  })

  it('generates unique values across many calls', () => {
    // 8 random chars from a 33-char alphabet (~1.3 trillion combinations)
    // makes a collision across 2000 calls astronomically unlikely, even
    // when many of them share the same millisecond timestamp component.
    const references = new Set(
      Array.from({ length: 2000 }, () => generateComplaintReference()),
    )
    expect(references.size).toBe(2000)
  })

  it('rejects malformed references', () => {
    expect(isValidComplaintReference('not-a-reference')).toBe(false)
    expect(isValidComplaintReference('PCR-2026-short')).toBe(false)
  })
})
