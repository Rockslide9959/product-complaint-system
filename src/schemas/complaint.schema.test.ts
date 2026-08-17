import { describe, expect, it } from 'vitest'
import { complaintSubmissionSchema } from './complaint.schema'

function validSubmission() {
  return {
    customer: {
      name: 'Jane Customer',
      email: 'jane@example.com',
      phone: '555-0100',
      preferredContactMethod: 'email' as const,
      companyName: '',
      location: '',
    },
    product: {
      productName: 'Widget 3000',
      skuOrModelNumber: 'WID-3000',
      batchLotSerialNumber: '',
      dateOfPurchase: '2026-01-05',
      invoiceNumber: '',
      storeOrLocation: '',
    },
    complaint: {
      summary: 'The widget stopped working after two days of normal use.',
      category: 'product_defect' as const,
      dateIssueDiscovered: '2026-01-07',
      quantityAffected: '',
      productStillUsable: false,
      injuryOccurred: false,
      injuryExplanation: '',
      evidenceLinks: [],
    },
    consentConfirmed: true,
  }
}

describe('complaintSubmissionSchema', () => {
  it('accepts a fully valid submission', () => {
    const result = complaintSubmissionSchema.safeParse(validSubmission())
    expect(result.success).toBe(true)
  })

  it('rejects an invalid email address', () => {
    const data = validSubmission()
    data.customer.email = 'not-an-email'
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(false)
  })

  it('rejects a summary shorter than 20 characters', () => {
    const data = validSubmission()
    data.complaint.summary = 'too short'
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(false)
  })

  it('requires an injury explanation when an injury occurred', () => {
    const data = validSubmission()
    data.complaint.injuryOccurred = true
    data.complaint.injuryExplanation = ''
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(false)
  })

  it('accepts an injury explanation when provided', () => {
    const data = validSubmission()
    data.complaint.injuryOccurred = true
    data.complaint.injuryExplanation = 'Minor cut while handling the broken part.'
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(true)
  })

  it('rejects a non-http(s) evidence link', () => {
    const data = validSubmission()
    // @ts-expect-error testing invalid runtime input
    data.complaint.evidenceLinks = ['ftp://example.com/photo.jpg']
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(false)
  })

  it('accepts a valid https evidence link', () => {
    const data = validSubmission()
    // @ts-expect-error testing valid runtime input
    data.complaint.evidenceLinks = ['https://example.com/photo.jpg']
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(true)
  })

  it('rejects a non-numeric quantity affected', () => {
    const data = validSubmission()
    data.complaint.quantityAffected = 'a lot'
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(false)
  })

  it('accepts a blank quantity affected (optional)', () => {
    const data = validSubmission()
    data.complaint.quantityAffected = ''
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(true)
  })

  it('rejects when consent is not confirmed', () => {
    const data = validSubmission()
    data.consentConfirmed = false
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(false)
  })

  it('rejects a future date of purchase', () => {
    const data = validSubmission()
    const future = new Date()
    future.setFullYear(future.getFullYear() + 1)
    data.product.dateOfPurchase = future.toISOString().slice(0, 10)
    const result = complaintSubmissionSchema.safeParse(data)
    expect(result.success).toBe(false)
  })
})
