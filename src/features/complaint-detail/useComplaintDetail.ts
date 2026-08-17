import { useEffect, useState } from 'react'
import type { Complaint } from '@/schemas/complaint.schema'
import type { HistoryEvent } from '@/schemas/history.schema'
import { subscribeToComplaint, subscribeToHistory } from '@/lib/firestore/complaintDetail'

interface UseComplaintDetailResult {
  complaint: Complaint | null | undefined // undefined = still loading, null = not found
  history: HistoryEvent[]
  isLoading: boolean
  error: string | null
}

/**
 * Callers should key their component on complaintId (e.g.
 * `<Page key={id} />`) rather than relying on this hook to reset its state
 * when the id changes — that keeps this effect a plain "subscribe once per
 * mount" rather than needing to manually clear state at the top of the
 * effect body.
 */
export function useComplaintDetail(complaintId: string): UseComplaintDetailResult {
  const [complaint, setComplaint] = useState<Complaint | null | undefined>(undefined)
  const [history, setHistory] = useState<HistoryEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const unsubscribeComplaint = subscribeToComplaint(
      complaintId,
      (data) => {
        setComplaint(data)
        setIsLoading(false)
      },
      (firestoreError) => {
        console.error(firestoreError)
        setError(
          'Unable to load this complaint. Please check your connection and try again.',
        )
        setIsLoading(false)
      },
    )

    const unsubscribeHistory = subscribeToHistory(
      complaintId,
      (events) => setHistory(events),
      (firestoreError) => console.error(firestoreError),
    )

    return () => {
      unsubscribeComplaint()
      unsubscribeHistory()
    }
  }, [complaintId])

  return { complaint, history, isLoading, error }
}
