import { useState } from 'react'
import type { Complaint } from '@/schemas/complaint.schema'
import { Button } from '@/components/ui/Button'
import { branding } from '@/config/branding'

export function PdfExportButton({ complaint }: { complaint: Complaint }) {
  const [error, setError] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)

  async function handleClick() {
    setError(null)
    setIsGenerating(true)
    try {
      // jsPDF is a sizeable dependency only ever needed here, so it's
      // dynamically imported on click rather than bundled with every staff
      // page — most visits to the complaint detail page never trigger it.
      const { downloadComplaintPdf } = await import('@/lib/pdf/generateComplaintPdf')
      downloadComplaintPdf(complaint, { companyName: branding.companyName })
    } catch (err) {
      console.error(err)
      setError('Could not generate the PDF. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div>
      <Button variant="secondary" onClick={handleClick} disabled={isGenerating}>
        {isGenerating ? 'Preparing PDF…' : 'Download PDF'}
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
