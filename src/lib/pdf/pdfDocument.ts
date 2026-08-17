import { jsPDF } from 'jspdf'

const MARGIN = 16 // mm
const LINE_HEIGHT = 5 // mm, matches ~10pt body text at this scale
const LABEL_WIDTH = 55 // mm, left column width for key/value rows

/**
 * Thin wrapper around jsPDF that draws content top-to-bottom and inserts a
 * new page whenever the next block wouldn't fit — checked line-by-line, not
 * just block-by-block, so a single very long field can itself span a page
 * break cleanly instead of overflowing past the bottom margin.
 */
export class PdfDocument {
  readonly doc: jsPDF
  private y: number
  private readonly pageWidth: number
  private readonly pageHeight: number
  private readonly contentWidth: number

  constructor() {
    this.doc = new jsPDF({ unit: 'mm', format: 'a4' })
    this.pageWidth = this.doc.internal.pageSize.getWidth()
    this.pageHeight = this.doc.internal.pageSize.getHeight()
    this.contentWidth = this.pageWidth - MARGIN * 2
    this.y = MARGIN
    this.doc.setFont('helvetica', 'normal')
    this.doc.setFontSize(10)
  }

  private ensureSpace(height: number): void {
    if (this.y + height > this.pageHeight - MARGIN) {
      this.doc.addPage()
      this.y = MARGIN
    }
  }

  private drawLines(lines: string[], x: number, width: number): void {
    for (const line of lines) {
      this.ensureSpace(LINE_HEIGHT)
      this.doc.text(line, x, this.y, { maxWidth: width })
      this.y += LINE_HEIGHT
    }
  }

  addSpacer(height: number): void {
    this.y += height
  }

  addTitle(companyName: string, documentTitle: string): void {
    this.doc.setFont('helvetica', 'bold')
    this.doc.setFontSize(16)
    this.doc.text(companyName, MARGIN, this.y)
    this.y += 7
    this.doc.setFontSize(12)
    this.doc.setFont('helvetica', 'normal')
    this.doc.text(documentTitle, MARGIN, this.y)
    this.y += 8
    this.doc.setDrawColor(180)
    this.doc.line(MARGIN, this.y, this.pageWidth - MARGIN, this.y)
    this.y += 6
    this.doc.setFontSize(10)
  }

  addDocumentHeader(fields: { label: string; value: string }[]): void {
    for (const field of fields) {
      this.addKeyValue(field.label, field.value)
    }
    this.y += 3
  }

  addSectionHeading(text: string): void {
    this.ensureSpace(10)
    this.doc.setFont('helvetica', 'bold')
    this.doc.setFontSize(12)
    this.doc.text(text, MARGIN, this.y)
    this.y += 1.5
    this.doc.setDrawColor(210)
    this.doc.line(MARGIN, this.y, this.pageWidth - MARGIN, this.y)
    this.y += 5.5
    this.doc.setFont('helvetica', 'normal')
    this.doc.setFontSize(10)
  }

  addKeyValue(label: string, value: string): void {
    const valueWidth = this.contentWidth - LABEL_WIDTH
    const lines: string[] = this.doc.splitTextToSize(value, valueWidth)

    this.ensureSpace(LINE_HEIGHT)
    this.doc.setFont('helvetica', 'bold')
    this.doc.text(label, MARGIN, this.y)
    this.doc.setFont('helvetica', 'normal')
    this.doc.text(lines[0] ?? '', MARGIN + LABEL_WIDTH, this.y)
    this.y += LINE_HEIGHT

    this.drawLines(lines.slice(1), MARGIN + LABEL_WIDTH, valueWidth)
    this.y += 1.5
  }

  addParagraph(label: string, text: string): void {
    this.ensureSpace(LINE_HEIGHT)
    this.doc.setFont('helvetica', 'bold')
    this.doc.text(label, MARGIN, this.y)
    this.y += LINE_HEIGHT

    this.doc.setFont('helvetica', 'normal')
    const lines: string[] = this.doc.splitTextToSize(text, this.contentWidth)
    this.drawLines(lines, MARGIN, this.contentWidth)
    this.y += 2.5
  }

  addEmptyMessage(text: string): void {
    this.ensureSpace(LINE_HEIGHT)
    this.doc.setFont('helvetica', 'italic')
    this.doc.setTextColor(120)
    this.doc.text(text, MARGIN, this.y)
    this.doc.setTextColor(0)
    this.doc.setFont('helvetica', 'normal')
    this.y += LINE_HEIGHT + 2.5
  }

  /** Call once, after all content has been added. Stamps every page with a footer. */
  finalizeWithPageNumbers(generatedDateLabel: string): void {
    const pageCount = this.doc.getNumberOfPages()
    for (let page = 1; page <= pageCount; page += 1) {
      this.doc.setPage(page)
      this.doc.setFont('helvetica', 'normal')
      this.doc.setFontSize(8)
      this.doc.setTextColor(130)
      this.doc.text(generatedDateLabel, MARGIN, this.pageHeight - 10)
      this.doc.text(
        `Page ${page} of ${pageCount}`,
        this.pageWidth - MARGIN,
        this.pageHeight - 10,
        {
          align: 'right',
        },
      )
      this.doc.setTextColor(0)
    }
  }
}
