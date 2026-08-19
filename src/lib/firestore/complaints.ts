import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type FieldValue,
  type FirestoreError,
} from 'firebase/firestore'
import { db } from '@/config/firebase'
import {
  complaintSchema,
  type ComplaintSubmission,
  type Complaint,
} from '@/schemas/complaint.schema'
import type { CustomerDetails } from '@/schemas/customer.schema'
import type { ProductDetails } from '@/schemas/product.schema'
import type { ComplaintDetails } from '@/schemas/complaintDetails.schema'
import type { ComplaintAttachment } from '@/schemas/attachment.schema'
import { generateComplaintReference } from '@/lib/referenceNumber'
import { removeUndefined } from './removeUndefined'

/**
 * Shape written to Firestore for a brand-new complaint. Mirrors the "create"
 * branch of firestore.rules exactly — status/priority are locked to their
 * defaults and every staff-only section is forced empty, both here and in
 * the rules, so a customer request can never smuggle in privileged data.
 */
export interface NewComplaintPayload {
  referenceNumber: string
  customerUid: string
  customer: CustomerDetails
  product: ProductDetails
  complaint: ComplaintDetails
  status: 'new'
  priority: 'normal'
  internalAssessment: Record<string, never>
  factoryResponse: Record<string, never>
  resolution: Record<string, never>
  attachments: ComplaintAttachment[]
  createdAt: FieldValue
  updatedAt: FieldValue
  submittedAt: FieldValue
}

/**
 * Reserves a complaint document id up front, without writing anything.
 * Needed because supporting-evidence files must be uploaded to Neon Object
 * Storage under a complaints/{complaintId}/... key *before* the complaint
 * document itself is written (so the attachment metadata can be included
 * in that single create write, matching this app's one-flat-write
 * submission pattern) — so the id has to exist before the document does.
 */
export function reserveComplaintId(): string {
  return doc(collection(db, 'complaints')).id
}

export interface SubmitComplaintResult {
  referenceNumber: string
  complaintId: string
}

/** The form keeps quantityAffected as a string (see complaintDetailsFormSchema); this converts it to the number Firestore stores. */
export function toStoredComplaintDetails(
  form: ComplaintSubmission['complaint'],
): ComplaintDetails {
  return {
    summary: form.summary,
    category: form.category,
    dateIssueDiscovered: form.dateIssueDiscovered,
    quantityAffected:
      form.quantityAffected === '' ? undefined : Number(form.quantityAffected),
    productStillUsable: form.productStillUsable,
    injuryOccurred: form.injuryOccurred,
    injuryExplanation: form.injuryExplanation,
    evidenceLinks: form.evidenceLinks,
  }
}

/**
 * Pure mapping from validated form data to the exact document shape
 * firestore.rules expects for a new complaint. Kept separate from
 * submitComplaint() (which also performs the network write) so the mapping
 * itself is unit-testable without touching Firestore.
 */
export function buildComplaintPayload(
  submission: ComplaintSubmission,
  customerUid: string,
  referenceNumber: string,
  attachments: ComplaintAttachment[] = [],
): NewComplaintPayload {
  return {
    referenceNumber,
    customerUid,
    customer: removeUndefined(submission.customer) as CustomerDetails,
    product: removeUndefined(submission.product) as ProductDetails,
    complaint: removeUndefined(
      toStoredComplaintDetails(submission.complaint),
    ) as ComplaintDetails,
    status: 'new',
    priority: 'normal',
    internalAssessment: {},
    factoryResponse: {},
    resolution: {},
    attachments,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    submittedAt: serverTimestamp(),
  }
}

/**
 * Writes the complaint to the id reserved by reserveComplaintId(). Uses
 * setDoc rather than addDoc for exactly that reason — addDoc can't target
 * a pre-chosen id. firestore.rules' `create` branch applies identically
 * either way.
 */
export async function submitComplaint(
  submission: ComplaintSubmission,
  customerUid: string,
  complaintId: string,
  attachments: ComplaintAttachment[] = [],
): Promise<SubmitComplaintResult> {
  const referenceNumber = generateComplaintReference()
  const payload = buildComplaintPayload(
    submission,
    customerUid,
    referenceNumber,
    attachments,
  )

  await setDoc(doc(db, 'complaints', complaintId), payload)

  return { referenceNumber, complaintId }
}

// Bounds the dashboard's read cost to a fixed number of the most recent
// complaints instead of the entire collection. Comfortably covers realistic
// volumes on the Spark free tier's daily read quota; if complaint volume
// eventually outgrows this, the natural next step is server-side filtered
// queries with composite indexes instead of the client-side filtering the
// dashboard uses today.
const DASHBOARD_COMPLAINTS_LIMIT = 500

/**
 * Live-subscribes to the most recent complaints for the staff dashboard.
 * `onData` receives the full current list on every change, plus the ids of
 * any documents that were newly added since the previous snapshot (empty on
 * the very first call, so the initial load isn't reported as "new").
 */
export function subscribeToComplaints(
  onData: (complaints: Complaint[], addedIds: string[]) => void,
  onError: (error: FirestoreError) => void,
): () => void {
  const complaintsQuery = query(
    collection(db, 'complaints'),
    orderBy('createdAt', 'desc'),
    limit(DASHBOARD_COMPLAINTS_LIMIT),
  )

  let isFirstSnapshot = true

  return onSnapshot(
    complaintsQuery,
    (snapshot) => {
      const complaints: Complaint[] = []
      for (const docSnapshot of snapshot.docs) {
        const parsed = complaintSchema.safeParse({
          id: docSnapshot.id,
          ...docSnapshot.data(),
        })
        if (parsed.success) {
          complaints.push(parsed.data)
        } else {
          console.warn(
            `Skipping malformed complaint document ${docSnapshot.id}`,
            parsed.error,
          )
        }
      }

      const addedIds = isFirstSnapshot
        ? []
        : snapshot
            .docChanges()
            .filter((change) => change.type === 'added')
            .map((change) => change.doc.id)
      isFirstSnapshot = false

      onData(complaints, addedIds)
    },
    onError,
  )
}
