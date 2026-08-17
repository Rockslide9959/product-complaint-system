import type { jsPDF } from 'jspdf'
import type { Complaint } from '@/schemas/complaint.schema'
import { buildComplaintPdfData } from './complaintPdfData'
import { PdfDocument } from './pdfDocument'

export function generateComplaintPdf(
  complaint: Complaint,
  branding: { companyName: string },
): jsPDF {
  const data = buildComplaintPdfData(complaint, branding)
  const pdf = new PdfDocument()

  pdf.addTitle(data.companyName, data.documentTitle)
  pdf.addDocumentHeader([
    { label: 'Reference number', value: data.referenceNumber },
    { label: 'Current status', value: data.currentStatus },
    { label: 'Submission date', value: data.submissionDate },
  ])

  for (const section of data.sections) {
    pdf.addSectionHeading(section.heading)

    if (section.emptyMessage) {
      pdf.addEmptyMessage(section.emptyMessage)
      continue
    }

    for (const field of section.fields ?? []) {
      pdf.addKeyValue(field.label, field.value)
    }
    for (const paragraph of section.paragraphs ?? []) {
      pdf.addParagraph(paragraph.label, paragraph.value)
    }
  }

  pdf.finalizeWithPageNumbers(`Generated ${data.generatedDate}`)

  return pdf.doc
}

export function downloadComplaintPdf(
  complaint: Complaint,
  branding: { companyName: string },
): void {
  const doc = generateComplaintPdf(complaint, branding)
  doc.save(`${complaint.referenceNumber}.pdf`)
}
