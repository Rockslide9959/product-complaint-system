import { priorityLabels, type Priority } from '@/schemas/enums'

const PRIORITY_CLASSES: Record<Priority, string> = {
  low: 'bg-slate-100 text-slate-600',
  normal: 'bg-slate-100 text-slate-700',
  high: 'bg-orange-50 text-orange-700',
  urgent: 'bg-red-50 text-red-700',
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${PRIORITY_CLASSES[priority]}`}
    >
      {priorityLabels[priority]}
    </span>
  )
}
