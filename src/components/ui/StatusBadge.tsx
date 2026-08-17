import { complaintStatusLabels, type ComplaintStatus } from '@/schemas/enums'

const STATUS_CLASSES: Record<ComplaintStatus, string> = {
  new: 'bg-blue-50 text-blue-700',
  under_review: 'bg-blue-50 text-blue-700',
  awaiting_customer_info: 'bg-amber-50 text-amber-700',
  awaiting_factory_response: 'bg-amber-50 text-amber-700',
  in_progress: 'bg-violet-50 text-violet-700',
  resolved: 'bg-green-50 text-green-700',
  closed: 'bg-slate-100 text-slate-600',
  rejected: 'bg-red-50 text-red-700',
}

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_CLASSES[status]}`}
    >
      {complaintStatusLabels[status]}
    </span>
  )
}
