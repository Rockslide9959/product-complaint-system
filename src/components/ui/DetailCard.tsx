import type { ReactNode } from 'react'

interface DetailCardProps {
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function DetailCard({ title, action, children, className }: DetailCardProps) {
  return (
    <section
      className={`rounded-lg border border-slate-200 bg-white p-4 sm:p-5 ${className ?? ''}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  )
}

interface InfoRowProps {
  label: string
  value: ReactNode
}

export function InfoRow({ label, value }: InfoRowProps) {
  return (
    <div className="flex flex-col gap-0.5 py-1.5 sm:flex-row sm:gap-2">
      <dt className="text-sm text-slate-500 sm:w-44 sm:shrink-0">{label}</dt>
      <dd className="text-sm break-words text-slate-900">{value || '—'}</dd>
    </div>
  )
}

export function InfoGrid({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-slate-100">{children}</dl>
}
