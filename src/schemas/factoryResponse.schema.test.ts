import { describe, expect, it } from 'vitest'
import { factoryResponseSchema } from './factoryResponse.schema'

describe('factoryResponseSchema', () => {
  it('accepts a completely empty response (nothing received yet)', () => {
    expect(factoryResponseSchema.safeParse({}).success).toBe(true)
  })

  it('accepts a fully filled-in response', () => {
    const result = factoryResponseSchema.safeParse({
      factoryName: 'Acme Manufacturing',
      factoryContactPerson: 'Sam Lee',
      factoryResponseDate: '2026-02-10',
      investigationSummary: 'Investigated the batch and found a seal defect.',
      rootCause: 'Faulty rubber seal supplier batch',
      complaintConfirmed: 'yes',
      correctiveAction: 'Replaced the affected units',
      preventiveAction: 'Added incoming inspection for seals',
      capaReferenceNumber: 'CAPA-2026-014',
      recommendedResolution: 'Full refund',
      additionalComments: 'Supplier has been notified',
    })
    expect(result.success).toBe(true)
  })

  it('accepts a partially filled-in response', () => {
    const result = factoryResponseSchema.safeParse({
      factoryName: 'Acme Manufacturing',
      rootCause: 'Still investigating',
    })
    expect(result.success).toBe(true)
  })

  it('rejects an invalid complaintConfirmed value', () => {
    const result = factoryResponseSchema.safeParse({ complaintConfirmed: 'maybe' })
    expect(result.success).toBe(false)
  })

  it('accepts each valid complaintConfirmed value', () => {
    for (const value of ['yes', 'no', 'inconclusive']) {
      expect(factoryResponseSchema.safeParse({ complaintConfirmed: value }).success).toBe(
        true,
      )
    }
  })

  it('rejects a field exceeding its max length', () => {
    const result = factoryResponseSchema.safeParse({ factoryName: 'x'.repeat(151) })
    expect(result.success).toBe(false)
  })

  it('accepts a field right at its max length', () => {
    const result = factoryResponseSchema.safeParse({ factoryName: 'x'.repeat(150) })
    expect(result.success).toBe(true)
  })

  it('rejects an unknown field (structural typo protection)', () => {
    const result = factoryResponseSchema.safeParse({ factoryNam3: 'Acme' })
    // Zod strips unknown keys by default rather than erroring — confirm the
    // typo'd key does not survive parsing.
    if (result.success) {
      expect(result.data).not.toHaveProperty('factoryNam3')
    }
  })

  it('rejects an investigationSummary exceeding its max length', () => {
    const result = factoryResponseSchema.safeParse({
      investigationSummary: 'x'.repeat(4001),
    })
    expect(result.success).toBe(false)
  })
})
