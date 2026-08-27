import { Link, useParams } from 'react-router-dom'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { PriorityBadge } from '@/components/ui/PriorityBadge'
import { useComplaintDetail } from './useComplaintDetail'
import { CompletionControl } from './sections/CompletionControl'
import { ComplaintOverviewSection } from './sections/ComplaintOverviewSection'
import { AttachmentsSection } from './sections/AttachmentsSection'
import { InternalManagementSection } from './sections/InternalManagementSection'
import { FactoryResponseSection } from './sections/FactoryResponseSection'
import { ResolutionSection } from './sections/ResolutionSection'
import { HistoryTimeline } from './sections/HistoryTimeline'
import { PdfExportButton } from './PdfExportButton'

export default function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>()
  // Keyed on id so navigating between two complaints (e.g. via the back
  // button and a different detail link) fully remounts this subtree —
  // useComplaintDetail then starts fresh instead of needing to manually
  // reset its state when the id prop changes.
  return <ComplaintDetailContent key={id} complaintId={id ?? ''} />
}

function ComplaintDetailContent({ complaintId }: { complaintId: string }) {
  const { complaint, history, isLoading, error } = useComplaintDetail(complaintId)

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <Link
        to="/staff/dashboard"
        className="text-sm font-medium text-slate-500 hover:text-slate-700"
      >
        &larr; Back to dashboard
      </Link>

      {isLoading && (
        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-500">Loading complaint…</p>
        </div>
      )}

      {!isLoading && error && (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-red-200 bg-red-50 p-6 text-center"
        >
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {!isLoading && !error && complaint === null && (
        <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">This complaint could not be found.</p>
        </div>
      )}

      {!isLoading && !error && complaint && (
        <>
          <header className="mt-4 mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-mono text-lg font-semibold text-slate-900">
                {complaint.referenceNumber}
              </h1>
              <StatusBadge status={complaint.status} />
              <PriorityBadge priority={complaint.priority} />
            </div>
            <PdfExportButton complaint={complaint} />
          </header>

          <div className="mb-4">
            <CompletionControl complaint={complaint} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <ComplaintOverviewSection complaint={complaint} />
              <AttachmentsSection complaint={complaint} />
              <InternalManagementSection complaint={complaint} />
              <FactoryResponseSection complaint={complaint} />
              <ResolutionSection complaint={complaint} />
            </div>
            <div className="lg:col-span-1">
              <HistoryTimeline complaint={complaint} history={history} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
