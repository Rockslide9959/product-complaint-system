import {
  collection,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  type FirestoreError,
  type WriteBatch,
} from 'firebase/firestore'
import { db } from '@/config/firebase'
import { complaintSchema, type Complaint } from '@/schemas/complaint.schema'
import {
  historyEventSchema,
  type HistoryEvent,
  type NewHistoryEvent,
} from '@/schemas/history.schema'
import type { ComplaintStatus, Priority } from '@/schemas/enums'
import type { InternalAssessment } from '@/schemas/internalAssessment.schema'
import type { FactoryResponse } from '@/schemas/factoryResponse.schema'
import type { FinalResolution } from '@/schemas/resolution.schema'
import { removeUndefined } from './removeUndefined'

export function subscribeToComplaint(
  id: string,
  onData: (complaint: Complaint | null) => void,
  onError: (error: FirestoreError) => void,
): () => void {
  return onSnapshot(
    doc(db, 'complaints', id),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null)
        return
      }
      const parsed = complaintSchema.safeParse({ id: snapshot.id, ...snapshot.data() })
      if (parsed.success) {
        onData(parsed.data)
      } else {
        console.warn(`Malformed complaint document ${id}`, parsed.error)
        onData(null)
      }
    },
    onError,
  )
}

export function subscribeToHistory(
  complaintId: string,
  onData: (events: HistoryEvent[]) => void,
  onError: (error: FirestoreError) => void,
): () => void {
  const historyQuery = query(
    collection(db, 'complaints', complaintId, 'history'),
    orderBy('timestamp', 'asc'),
  )

  return onSnapshot(
    historyQuery,
    (snapshot) => {
      const events: HistoryEvent[] = []
      for (const docSnapshot of snapshot.docs) {
        const parsed = historyEventSchema.safeParse({
          id: docSnapshot.id,
          ...docSnapshot.data(),
        })
        if (parsed.success) {
          events.push(parsed.data)
        } else {
          console.warn(`Malformed history event ${docSnapshot.id}`, parsed.error)
        }
      }
      onData(events)
    },
    onError,
  )
}

function appendHistoryEvents(
  batch: WriteBatch,
  complaintId: string,
  events: NewHistoryEvent[],
) {
  for (const event of events) {
    const historyRef = doc(collection(db, 'complaints', complaintId, 'history'))
    batch.set(historyRef, {
      ...removeUndefined(event as unknown as Record<string, unknown>),
      timestamp: serverTimestamp(),
    })
  }
}

export async function saveInternalManagement(
  complaintId: string,
  fields: {
    status: ComplaintStatus
    priority: Priority
    internalAssessment: InternalAssessment
  },
  historyEvents: NewHistoryEvent[],
): Promise<void> {
  const batch = writeBatch(db)
  batch.update(doc(db, 'complaints', complaintId), {
    status: fields.status,
    priority: fields.priority,
    internalAssessment: removeUndefined(
      fields.internalAssessment as Record<string, unknown>,
    ),
    updatedAt: serverTimestamp(),
  })
  appendHistoryEvents(batch, complaintId, historyEvents)
  await batch.commit()
}

/**
 * Flips the staff-only "completed" archive flag on a complaint (see
 * complaint.schema.ts). Marking complete stamps who/when; reopening clears
 * both. Either way an audit-history event is appended in the same batch.
 */
export async function setComplaintCompletion(
  complaintId: string,
  completed: boolean,
  staff: { uid: string; displayName: string },
): Promise<void> {
  const batch = writeBatch(db)
  batch.update(doc(db, 'complaints', complaintId), {
    completed,
    completedAt: completed ? serverTimestamp() : deleteField(),
    completedByName: completed ? staff.displayName : deleteField(),
    updatedAt: serverTimestamp(),
  })
  appendHistoryEvents(batch, complaintId, [
    {
      type: completed ? 'complaint_completed' : 'complaint_reopened',
      description: completed ? 'Complaint marked as complete' : 'Complaint reopened',
      staffUid: staff.uid,
      staffDisplayName: staff.displayName,
    },
  ])
  await batch.commit()
}

export async function saveFactoryResponse(
  complaintId: string,
  factoryResponse: FactoryResponse,
  historyEvents: NewHistoryEvent[],
): Promise<void> {
  const batch = writeBatch(db)
  batch.update(doc(db, 'complaints', complaintId), {
    factoryResponse: removeUndefined(factoryResponse as Record<string, unknown>),
    updatedAt: serverTimestamp(),
  })
  appendHistoryEvents(batch, complaintId, historyEvents)
  await batch.commit()
}

export async function saveResolution(
  complaintId: string,
  resolution: FinalResolution,
  historyEvents: NewHistoryEvent[],
): Promise<void> {
  const batch = writeBatch(db)
  batch.update(doc(db, 'complaints', complaintId), {
    resolution: removeUndefined(resolution as Record<string, unknown>),
    updatedAt: serverTimestamp(),
  })
  appendHistoryEvents(batch, complaintId, historyEvents)
  await batch.commit()
}
