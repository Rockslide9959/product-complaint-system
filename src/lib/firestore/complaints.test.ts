import { describe, expect, it } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'
import type { ComplaintAttachment } from '@/schemas/attachment.schema'
import { buildComplaintPayload, toStoredComplaintDetails } from './complaints'

function validSubmission(): ComplaintSubmission {
  return {
    customer: {
      name: 'Jane Customer',
      email: 'jane@example.com',
      phone: '555-0100',
      preferredContactMethod: 'email',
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
      category: 'product_defect',
      dateIssueDiscovered: '2026-01-07',
      quantityAffected: '3',
      productStillUsable: false,
      injuryOccurred: false,
      injuryExplanation: '',
      evidenceLinks: ['https://example.com/photo.jpg'],
    },
    consentConfirmed: true,
  }
}

describe('toStoredComplaintDetails', () => {
  it('converts a blank quantityAffected string to undefined', () => {
    const submission = validSubmission()
    submission.complaint.quantityAffected = ''
    const result = toStoredComplaintDetails(submission.complaint)
    expect(result.quantityAffected).toBeUndefined()
  })

  it('converts a numeric quantityAffected string to a number', () => {
    const submission = validSubmission()
    submission.complaint.quantityAffected = '42'
    const result = toStoredComplaintDetails(submission.complaint)
    expect(result.quantityAffected).toBe(42)
  })
})

describe('buildComplaintPayload', () => {
  it('forces status to "new" and priority to "normal"', () => {
    const payload = buildComplaintPayload(
      validSubmission(),
      'uid-123',
      'PCR-2026-ABCDEFGHIJKLMN',
    )
    expect(payload.status).toBe('new')
    expect(payload.priority).toBe('normal')
  })

  it('forces every staff-only section to an empty object', () => {
    const payload = buildComplaintPayload(
      validSubmission(),
      'uid-123',
      'PCR-2026-ABCDEFGHIJKLMN',
    )
    expect(payload.internalAssessment).toEqual({})
    expect(payload.factoryResponse).toEqual({})
    expect(payload.resolution).toEqual({})
  })

  it('carries through the customer uid and reference number', () => {
    const payload = buildComplaintPayload(
      validSubmission(),
      'uid-123',
      'PCR-2026-ABCDEFGHIJKLMN',
    )
    expect(payload.customerUid).toBe('uid-123')
    expect(payload.referenceNumber).toBe('PCR-2026-ABCDEFGHIJKLMN')
  })

  it('strips blank optional fields instead of writing empty strings', () => {
    const payload = buildComplaintPayload(
      validSubmission(),
      'uid-123',
      'PCR-2026-ABCDEFGHIJKLMN',
    )
    expect(payload.customer).not.toHaveProperty('companyName')
    expect(payload.customer).not.toHaveProperty('location')
    expect(payload.product).not.toHaveProperty('batchLotSerialNumber')
  })

  it('keeps required fields even though they are also strings', () => {
    const payload = buildComplaintPayload(
      validSubmission(),
      'uid-123',
      'PCR-2026-ABCDEFGHIJKLMN',
    )
    expect(payload.customer.name).toBe('Jane Customer')
    expect(payload.product.productName).toBe('Widget 3000')
  })

  it('sets server-timestamp sentinels for the timestamp fields', () => {
    const payload = buildComplaintPayload(
      validSubmission(),
      'uid-123',
      'PCR-2026-ABCDEFGHIJKLMN',
    )
    expect(payload.createdAt).toBeDefined()
    expect(payload.updatedAt).toBeDefined()
    expect(payload.submittedAt).toBeDefined()
  })

  it('defaults attachments to an empty array when none are given', () => {
    const payload = buildComplaintPayload(
      validSubmission(),
      'uid-123',
      'PCR-2026-ABCDEFGHIJKLMN',
    )
    expect(payload.attachments).toEqual([])
  })

  it('carries through a provided attachments array unchanged', () => {
    const attachment: ComplaintAttachment = {
      originalFileName: 'photo.jpg',
      storageObjectKey: 'complaints/c1/11111111-1111-1111-1111-111111111111.jpg',
      contentType: 'image/jpeg',
      fileSizeBytes: 12345,
      uploadedAtUtc: Timestamp.now(),
      uploadedByUserId: 'uid-123',
    }
    const payload = buildComplaintPayload(
      validSubmission(),
      'uid-123',
      'PCR-2026-ABCDEFGHIJKLMN',
      [attachment],
    )
    expect(payload.attachments).toEqual([attachment])
  })
})
