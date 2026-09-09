import type { Complaint } from '@/schemas/complaint.schema'
import {
  complaintCategoryLabels,
  complaintStatusLabels,
  regionLabels,
  resolutionTypeLabels,
  type ComplaintConfirmed,
} from '@/schemas/enums'
import { formatDate, formatTimestamp } from '@/lib/formatDate'

export interface PdfField {
  label: string
  value: string
}

export interface PdfSection {
  heading: string
  fields?: PdfField[]
  paragraphs?: PdfField[]
  /** Shown instead of fields/paragraphs when the section has no data yet (e.g. no factory response recorded). */
  emptyMessage?: string
}

export interface ComplaintPdfData {
  companyName: string
  documentTitle: string
  referenceNumber: string
  currentStatus: string
  submissionDate: string
  generatedDate: string
  sections: PdfSection[]
}

const confirmedLabels: Record<ComplaintConfirmed, string> = {
  yes: 'Yes',
  no: 'No',
  inconclusive: 'Inconclusive',
}

function textOrDash(value: string | undefined | null): string {
  return value && value.trim() !== '' ? value : '—'
}

/**
 * Pure mapping from a Complaint to everything the PDF should contain, in
 * order. Deliberately excludes internal-only fields (assigned staff,
 * priority, internal notes) — the exported PDF is a formal record of the
 * complaint and its resolution, not an internal working document.
 */
export function buildComplaintPdfData(
  complaint: Complaint,
  branding: { companyName: string },
  generatedAt: Date = new Date(),
): ComplaintPdfData {
  const sections: PdfSection[] = []

  sections.push({
    heading: 'Customer Details',
    fields: [
      { label: 'Name', value: textOrDash(complaint.customer.name) },
      { label: 'Email', value: textOrDash(complaint.customer.email) },
      { label: 'Phone', value: textOrDash(complaint.customer.phone) },
      {
        label: 'Preferred contact',
        value: complaint.customer.preferredContactMethod === 'email' ? 'Email' : 'Phone',
      },
      { label: 'Company', value: textOrDash(complaint.customer.companyName) },
      {
        label: 'Province / region',
        value: complaint.customer.region ? regionLabels[complaint.customer.region] : '—',
      },
      { label: 'Town / city', value: textOrDash(complaint.customer.location) },
    ],
  })

  sections.push({
    heading: 'Product Details',
    fields: [
      { label: 'Product name', value: textOrDash(complaint.product.productName) },
      {
        label: 'SKU / model number',
        value: textOrDash(complaint.product.skuOrModelNumber),
      },
      {
        label: 'Batch / lot / serial number',
        value: textOrDash(complaint.product.batchLotSerialNumber),
      },
      { label: 'Date of purchase', value: textOrDash(complaint.product.dateOfPurchase) },
      { label: 'Invoice number', value: textOrDash(complaint.product.invoiceNumber) },
      {
        label: 'Store / location purchased from',
        value: textOrDash(complaint.product.storeOrLocation),
      },
    ],
  })

  const evidenceLinksValue =
    complaint.complaint.evidenceLinks.length > 0
      ? complaint.complaint.evidenceLinks.join('\n')
      : '—'

  sections.push({
    heading: 'Complaint Description',
    fields: [
      { label: 'Category', value: complaintCategoryLabels[complaint.complaint.category] },
      {
        label: 'Date discovered',
        value: textOrDash(complaint.complaint.dateIssueDiscovered),
      },
      {
        label: 'Quantity affected',
        value: complaint.complaint.quantityAffected
          ? String(complaint.complaint.quantityAffected)
          : '—',
      },
      {
        label: 'Product still usable?',
        value: complaint.complaint.productStillUsable ? 'Yes' : 'No',
      },
      {
        label: 'Anyone injured?',
        value: complaint.complaint.injuryOccurred ? 'Yes' : 'No',
      },
    ],
    paragraphs: [
      { label: 'Summary', value: complaint.complaint.summary },
      ...(complaint.complaint.injuryOccurred
        ? [
            {
              label: 'Injury details',
              value: textOrDash(complaint.complaint.injuryExplanation),
            },
          ]
        : []),
      { label: 'Evidence links', value: evidenceLinksValue },
    ],
  })

  const fr = complaint.factoryResponse
  const hasFactoryResponse = Object.keys(fr).length > 0
  sections.push({
    heading: 'Factory Response',
    emptyMessage: hasFactoryResponse ? undefined : 'No factory response recorded yet.',
    fields: hasFactoryResponse
      ? [
          { label: 'Factory / manufacturer', value: textOrDash(fr.factoryName) },
          { label: 'Factory contact person', value: textOrDash(fr.factoryContactPerson) },
          { label: 'Response date', value: textOrDash(fr.factoryResponseDate) },
          {
            label: 'Complaint confirmed',
            value: fr.complaintConfirmed ? confirmedLabels[fr.complaintConfirmed] : '—',
          },
          { label: 'CAPA reference number', value: textOrDash(fr.capaReferenceNumber) },
        ]
      : undefined,
    paragraphs: hasFactoryResponse
      ? [
          { label: 'Investigation summary', value: textOrDash(fr.investigationSummary) },
          { label: 'Root cause', value: textOrDash(fr.rootCause) },
          { label: 'Corrective action', value: textOrDash(fr.correctiveAction) },
          { label: 'Preventive action', value: textOrDash(fr.preventiveAction) },
          {
            label: 'Recommended resolution',
            value: textOrDash(fr.recommendedResolution),
          },
          { label: 'Additional comments', value: textOrDash(fr.additionalComments) },
        ]
      : undefined,
  })

  const res = complaint.resolution
  const hasResolution = Object.keys(res).length > 0
  sections.push({
    heading: 'Final Resolution',
    emptyMessage: hasResolution ? undefined : 'No resolution recorded yet.',
    fields: hasResolution
      ? [
          {
            label: 'Resolution type',
            value: res.resolutionType ? resolutionTypeLabels[res.resolutionType] : '—',
          },
          {
            label: 'Customer accepted resolution?',
            value:
              res.customerAcceptedResolution === undefined
                ? '—'
                : res.customerAcceptedResolution
                  ? 'Yes'
                  : 'No',
          },
          { label: 'Resolution date', value: textOrDash(res.resolutionDate) },
          { label: 'Resolved by', value: textOrDash(res.resolvedBy) },
        ]
      : undefined,
    paragraphs: hasResolution
      ? [
          { label: 'Resolution summary', value: textOrDash(res.resolutionSummary) },
          { label: 'Closing comments', value: textOrDash(res.closingComments) },
        ]
      : undefined,
  })

  return {
    companyName: branding.companyName,
    documentTitle: 'Product Complaint Report',
    referenceNumber: complaint.referenceNumber,
    currentStatus: complaintStatusLabels[complaint.status],
    submissionDate: formatTimestamp(complaint.submittedAt),
    generatedDate: formatDate(generatedAt),
    sections,
  }
}
