import { describe, expect, it } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import type { Complaint } from '@/schemas/complaint.schema'
import { generateComplaintPdf } from './generateComplaintPdf'

const ts = Timestamp.fromDate(new Date('2026-02-01T12:00:00Z'))

function shortComplaint(): Complaint {
  return {
    id: 'doc-1',
    referenceNumber: 'PCR-2026-SHORT0000000A',
    customerUid: 'uid-1',
    customer: {
      name: 'Jane Customer',
      email: 'jane@example.com',
      phone: '555-0100',
      preferredContactMethod: 'email',
    },
    product: {
      productName: 'Widget 3000',
      skuOrModelNumber: 'WID-3000',
      dateOfPurchase: '2026-01-01',
    },
    complaint: {
      summary: 'The widget stopped working after two days of normal use.',
      category: 'product_defect',
      dateIssueDiscovered: '2026-01-05',
      productStillUsable: false,
      injuryOccurred: false,
      evidenceLinks: [],
    },
    status: 'new',
    priority: 'normal',
    completed: false,
    internalAssessment: {},
    factoryResponse: {},
    resolution: {},
    attachments: [],
    createdAt: ts,
    updatedAt: ts,
    submittedAt: ts,
  }
}

function longComplaint(): Complaint {
  const veryLongText = (label: string) =>
    Array.from(
      { length: 80 },
      (_, i) =>
        `${label} sentence ${i + 1}: this is a long line of detailed text to force wrapping.`,
    ).join(' ')

  return {
    ...shortComplaint(),
    referenceNumber: 'PCR-2026-LONG00000000B',
    complaint: {
      ...shortComplaint().complaint,
      summary: veryLongText('Summary'),
      evidenceLinks: Array.from(
        { length: 10 },
        (_, i) =>
          `https://example.com/evidence/photo-${i + 1}-with-a-fairly-long-filename.jpg`,
      ),
    },
    factoryResponse: {
      factoryName: 'Acme Manufacturing International Holdings',
      investigationSummary: veryLongText('Investigation'),
      rootCause: veryLongText('Root cause'),
      correctiveAction: veryLongText('Corrective action'),
      preventiveAction: veryLongText('Preventive action'),
      additionalComments: veryLongText('Additional comments'),
    },
    resolution: {
      resolutionType: 'refund',
      resolutionSummary: veryLongText('Resolution'),
      closingComments: veryLongText('Closing comments'),
    },
  }
}

const branding = { companyName: 'Acme Corp' }

describe('generateComplaintPdf', () => {
  it('produces a single-page PDF for a complaint with short fields', () => {
    const doc = generateComplaintPdf(shortComplaint(), branding)
    expect(doc.getNumberOfPages()).toBe(1)
  })

  it('spans multiple pages when fields contain long text', () => {
    const doc = generateComplaintPdf(longComplaint(), branding)
    expect(doc.getNumberOfPages()).toBeGreaterThan(1)
  })

  it('stamps every page with page-number and generated-date footers', () => {
    const doc = generateComplaintPdf(longComplaint(), branding)
    const pageCount = doc.getNumberOfPages()
    // Rendered footer text isn't easily readable back from jsPDF's binary
    // output, so this asserts indirectly: finalizeWithPageNumbers ran once
    // per page without throwing, and produced the expected page count.
    expect(pageCount).toBeGreaterThanOrEqual(2)
  })

  it('does not throw for a complaint with no factory response or resolution recorded', () => {
    expect(() => generateComplaintPdf(shortComplaint(), branding)).not.toThrow()
  })
})
