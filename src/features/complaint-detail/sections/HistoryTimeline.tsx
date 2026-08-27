import type { Complaint } from '@/schemas/complaint.schema'
import type { HistoryEvent } from '@/schemas/history.schema'
import type { HistoryEventType } from '@/schemas/enums'
import type { Timestamp } from 'firebase/firestore'
import { DetailCard } from '@/components/ui/DetailCard'
import { formatTimestamp } from '@/lib/formatDate'

const eventLabels: Record<HistoryEventType, string> = {
  complaint_submitted: 'Complaint submitted',
  status_changed: 'Status changed',
  priority_changed: 'Priority changed',
  assignment_changed: 'Assignment changed',
  factory_response_updated: 'Factory response updated',
  resolution_added: 'Resolution added',
  complaint_closed: 'Complaint closed',
  complaint_completed: 'Marked as complete',
  complaint_reopened: 'Reopened',
}

interface TimelineItem {
  key: string
  label: string
  description?: string
  timestamp: Timestamp
  staffDisplayName?: string
}

export function HistoryTimeline({
  complaint,
  history,
}: {
  complaint: Complaint
  history: HistoryEvent[]
}) {
  const items: TimelineItem[] = [
    {
      key: 'submitted',
      label: eventLabels.complaint_submitted,
      description: `Submitted by ${complaint.customer.name}`,
      timestamp: complaint.submittedAt,
    },
    ...history.map((event) => ({
      key: event.id,
      label: eventLabels[event.type],
      description: event.description,
      timestamp: event.timestamp,
      staffDisplayName: event.staffDisplayName,
    })),
  ].sort((a, b) => b.timestamp.toMillis() - a.timestamp.toMillis())

  return (
    <DetailCard title="Status history">
      <ol className="space-y-4">
        {items.map((item, index) => (
          <li key={item.key} className="relative pl-5">
            <span className="absolute top-1.5 left-0 h-2 w-2 rounded-full bg-brand-primary" />
            {index < items.length - 1 && (
              <span className="absolute top-3.5 bottom-[-1rem] left-[3px] w-px bg-slate-200" />
            )}
            <p className="text-sm font-medium text-slate-900">{item.label}</p>
            {item.description && item.description !== item.label && (
              <p className="text-sm text-slate-600">{item.description}</p>
            )}
            <p className="text-xs text-slate-400">
              {formatTimestamp(item.timestamp)}
              {item.staffDisplayName && ` · ${item.staffDisplayName}`}
            </p>
          </li>
        ))}
      </ol>
    </DetailCard>
  )
}
