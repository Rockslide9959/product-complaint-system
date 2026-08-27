import { describe, expect, it } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import type { Complaint } from '@/schemas/complaint.schema'
import { buildComplaintPdfData } from './complaintPdfData'

function baseComplaint(overrides: Partial<Complaint> = {}): Complaint {
  const ts = Timestamp.fromDate(new Date('2026-02-01T12:00:00Z'))
  return {
    id: 'doc-1',
    referenceNumber: 'PCR-2026-ABCDEF0123GHIJ',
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
    ...overrides,
  }
}

const branding = { companyName: 'Acme Corp' }

describe('buildComplaintPdfData', () => {
  it('includes the company name, reference number, status and dates', () => {
    const data = buildComplaintPdfData(
      baseComplaint(),
      branding,
      new Date('2026-03-01T00:00:00Z'),
    )
    expect(data.companyName).toBe('Acme Corp')
    expect(data.referenceNumber).toBe('PCR-2026-ABCDEF0123GHIJ')
    expect(data.currentStatus).toBe('New')
    expect(data.submissionDate).toContain('2026')
    expect(data.generatedDate).toContain('2026')
  })

  it('includes a customer details section with the right fields', () => {
    const data = buildComplaintPdfData(baseComplaint(), branding)
    const section = data.sections.find((s) => s.heading === 'Customer Details')
    expect(section).toBeDefined()
    expect(section?.fields).toEqual(
      expect.arrayContaining([{ label: 'Name', value: 'Jane Customer' }]),
    )
  })

  it('shows an empty-state message when no factory response has been recorded', () => {
    const data = buildComplaintPdfData(baseComplaint(), branding)
    const section = data.sections.find((s) => s.heading === 'Factory Response')
    expect(section?.emptyMessage).toBe('No factory response recorded yet.')
    expect(section?.fields).toBeUndefined()
  })

  it('includes factory response fields once one has been recorded', () => {
    const complaint = baseComplaint({
      factoryResponse: { factoryName: 'Acme Mfg', rootCause: 'Faulty seal' },
    })
    const data = buildComplaintPdfData(complaint, branding)
    const section = data.sections.find((s) => s.heading === 'Factory Response')
    expect(section?.emptyMessage).toBeUndefined()
    expect(section?.fields).toEqual(
      expect.arrayContaining([{ label: 'Factory / manufacturer', value: 'Acme Mfg' }]),
    )
    expect(section?.paragraphs).toEqual(
      expect.arrayContaining([{ label: 'Root cause', value: 'Faulty seal' }]),
    )
  })

  it('shows an empty-state message when no resolution has been recorded', () => {
    const data = buildComplaintPdfData(baseComplaint(), branding)
    const section = data.sections.find((s) => s.heading === 'Final Resolution')
    expect(section?.emptyMessage).toBe('No resolution recorded yet.')
  })

  it('includes resolution fields once one has been recorded', () => {
    const complaint = baseComplaint({
      resolution: { resolutionType: 'refund', customerAcceptedResolution: true },
    })
    const data = buildComplaintPdfData(complaint, branding)
    const section = data.sections.find((s) => s.heading === 'Final Resolution')
    expect(section?.fields).toEqual(
      expect.arrayContaining([
        { label: 'Resolution type', value: 'Refund' },
        { label: 'Customer accepted resolution?', value: 'Yes' },
      ]),
    )
  })

  it('includes injury details only when an injury occurred', () => {
    const withInjury = buildComplaintPdfData(
      baseComplaint({
        complaint: {
          ...baseComplaint().complaint,
          injuryOccurred: true,
          injuryExplanation: 'Minor cut',
        },
      }),
      branding,
    )
    const withoutInjury = buildComplaintPdfData(baseComplaint(), branding)

    const injurySection = withInjury.sections.find(
      (s) => s.heading === 'Complaint Description',
    )
    const noInjurySection = withoutInjury.sections.find(
      (s) => s.heading === 'Complaint Description',
    )

    expect(injurySection?.paragraphs?.some((p) => p.label === 'Injury details')).toBe(
      true,
    )
    expect(noInjurySection?.paragraphs?.some((p) => p.label === 'Injury details')).toBe(
      false,
    )
  })

  it('joins multiple evidence links with newlines', () => {
    const complaint = baseComplaint({
      complaint: {
        ...baseComplaint().complaint,
        evidenceLinks: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
      },
    })
    const data = buildComplaintPdfData(complaint, branding)
    const section = data.sections.find((s) => s.heading === 'Complaint Description')
    const evidenceParagraph = section?.paragraphs?.find(
      (p) => p.label === 'Evidence links',
    )
    expect(evidenceParagraph?.value).toBe(
      'https://example.com/a.jpg\nhttps://example.com/b.jpg',
    )
  })

  it('does not include internal-only fields anywhere in the output', () => {
    const complaint = baseComplaint({
      internalAssessment: {
        internalNotes: 'This is a secret internal note that should never be exported.',
        assignedStaffName: 'Pat Staffer',
      },
    })
    const data = buildComplaintPdfData(complaint, branding)
    const serialized = JSON.stringify(data)
    expect(serialized).not.toContain('secret internal note')
    expect(serialized).not.toContain('Pat Staffer')
  })
})
