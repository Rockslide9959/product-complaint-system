import { useEffect, useState } from 'react'
import type { Complaint } from '@/schemas/complaint.schema'
import { subscribeToComplaints } from '@/lib/firestore/complaints'

interface UseComplaintsRealtimeResult {
  complaints: Complaint[]
  isLoading: boolean
  error: string | null
  newlyArrived: Complaint[]
  dismissNewlyArrived: () => void
}

/** Live-subscribes to the dashboard's complaint list and tracks which ones arrived after the initial load, for the "new complaint received" notification. */
export function useComplaintsRealtime(): UseComplaintsRealtimeResult {
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newlyArrived, setNewlyArrived] = useState<Complaint[]>([])

  useEffect(() => {
    const unsubscribe = subscribeToComplaints(
      (data, addedIds) => {
        setComplaints(data)
        setIsLoading(false)
        setError(null)
        if (addedIds.length > 0) {
          const added = data.filter((complaint) => addedIds.includes(complaint.id))
          setNewlyArrived((prev) => [...added, ...prev])
        }
      },
      (firestoreError) => {
        console.error(firestoreError)
        setError('Unable to load complaints. Please check your connection and try again.')
        setIsLoading(false)
      },
    )

    return unsubscribe
  }, [])

  return {
    complaints,
    isLoading,
    error,
    newlyArrived,
    dismissNewlyArrived: () => setNewlyArrived([]),
  }
}
