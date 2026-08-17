import type { Complaint } from '@/schemas/complaint.schema'

interface NewComplaintToastProps {
  complaints: Complaint[]
  onDismiss: () => void
}

export function NewComplaintToast({ complaints, onDismiss }: NewComplaintToastProps) {
  if (complaints.length === 0) return null

  const message =
    complaints.length === 1
      ? `New complaint received: ${complaints[0]?.referenceNumber}`
      : `${complaints.length} new complaints received`

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg border border-blue-200 bg-white p-4 shadow-lg sm:inset-x-auto sm:right-4"
    >
      <p className="text-sm font-medium text-slate-900">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 text-sm font-medium text-brand-primary hover:underline"
      >
        Dismiss
      </button>
    </div>
  )
}
