import { useState } from 'react'
import type { Complaint } from '@/schemas/complaint.schema'
import { Button } from '@/components/ui/Button'
import { formatTimestamp } from '@/lib/formatDate'
import { useStaffAuth } from '@/features/auth/useStaffAuth'
import { setComplaintCompletion } from '@/lib/firestore/complaintDetail'

/**
 * The "mark this complaint as complete / reopen it" control shown on the
 * complaint detail page. Completion is a simple archive flag, separate from
 * `status` — a completed complaint moves into the dashboard's "Completed
 * complaints" section but is never hidden or deleted.
 */
export function CompletionControl({ complaint }: { complaint: Complaint }) {
  const { staffProfile } = useStaffAuth()
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function toggle(next: boolean) {
    if (!staffProfile) return
    setError(null)
    setIsSaving(true)
    try {
      await setComplaintCompletion(complaint.id, next, {
        uid: staffProfile.uid,
        displayName: staffProfile.displayName,
      })
    } catch {
      setError('Could not update the complaint. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  if (complaint.completed) {
    return (
      <section className="rounded-lg border border-green-200 bg-green-50 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-green-800">Marked as complete</p>
            <p className="mt-0.5 text-sm text-green-700">
              {complaint.completedAt
                ? `Completed on ${formatTimestamp(complaint.completedAt)}`
                : 'Completed'}
              {complaint.completedByName ? ` by ${complaint.completedByName}` : ''}
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => toggle(false)}
            disabled={isSaving}
            aria-busy={isSaving}
          >
            {isSaving ? 'Reopening…' : 'Reopen complaint'}
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {error}
          </p>
        )}
      </section>
    )
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Finished with this complaint?
          </p>
          <p className="mt-0.5 text-sm text-slate-600">
            Marking it complete moves it to the dashboard's completed section. You can
            still open it and reopen it later.
          </p>
        </div>
        <Button onClick={() => toggle(true)} disabled={isSaving} aria-busy={isSaving}>
          {isSaving ? 'Saving…' : 'Mark as complete'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </section>
  )
}
