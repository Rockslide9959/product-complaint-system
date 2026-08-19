import type { ComplaintSubmission } from '@/schemas/complaint.schema'
import type { ComplaintAttachment } from '@/schemas/attachment.schema'
import {
  reserveComplaintId as defaultReserveComplaintId,
  submitComplaint as defaultSubmitComplaint,
  type SubmitComplaintResult,
} from '@/lib/firestore/complaints'
import { uploadAttachments as defaultUploadAttachments } from '@/lib/attachments/uploadAttachments'
import {
  attachmentStorageService,
  type IAttachmentStorageService,
} from '@/lib/attachments/neonStorageService'
import type { AttachmentDraft } from './steps/attachmentDraft'

export interface SubmitWithAttachmentsParams {
  data: ComplaintSubmission
  attachments: AttachmentDraft[]
  customerUid: string
  getIdToken: () => Promise<string>
  onFileProgress?: (fileIndex: number, fraction: number) => void
  storageService?: IAttachmentStorageService
  reserveComplaintId?: () => string
  submitComplaint?: typeof defaultSubmitComplaint
  uploadAttachments?: typeof defaultUploadAttachments
}

export type SubmitWithAttachmentsOutcome =
  | { ok: true; result: SubmitComplaintResult }
  | { ok: false; stage: 'upload' | 'save'; message: string }

/**
 * The full "create a complaint that may have evidence attached" workflow,
 * pulled out of ComplaintFormPage so it can be unit-tested with fake
 * dependencies instead of a rendered form + mocked Firebase SDK. Covers
 * both failure modes that need cleanup:
 *  - a file fails to upload/confirm partway through (uploadAttachments
 *    itself cleans up whatever it already uploaded in *this* call before
 *    rethrowing);
 *  - every file uploads fine but the Firestore write fails afterwards
 *    (cleanup happens here, since uploadAttachments already returned
 *    successfully by that point).
 * Either way, the complaint document is only ever written once uploads
 * have fully succeeded, so a failed attempt never leaves a complaint
 * record with missing/broken attachments.
 */
export async function submitComplaintWithAttachments({
  data,
  attachments,
  customerUid,
  getIdToken,
  onFileProgress,
  storageService = attachmentStorageService,
  reserveComplaintId = defaultReserveComplaintId,
  submitComplaint = defaultSubmitComplaint,
  uploadAttachments = defaultUploadAttachments,
}: SubmitWithAttachmentsParams): Promise<SubmitWithAttachmentsOutcome> {
  // Reserved fresh on every call (including retries after a failure), so a
  // failed attempt's orphaned uploads, if any, are never collided with by
  // the next attempt.
  const complaintId = reserveComplaintId()
  let uploadedAttachments: ComplaintAttachment[] = []

  if (attachments.length > 0) {
    try {
      const idToken = await getIdToken()
      uploadedAttachments = await uploadAttachments({
        files: attachments.map((draft) => draft.file),
        complaintId,
        uploaderUid: customerUid,
        idToken,
        onFileProgress,
        storageService,
      })
    } catch (error) {
      return {
        ok: false,
        stage: 'upload',
        message:
          error instanceof Error
            ? error.message
            : 'Could not upload your files. Please check your connection and try again.',
      }
    }
  }

  try {
    const result = await submitComplaint(
      data,
      customerUid,
      complaintId,
      uploadedAttachments,
    )
    return { ok: true, result }
  } catch {
    if (uploadedAttachments.length > 0) {
      try {
        const idToken = await getIdToken()
        await storageService.cleanup({
          idToken,
          storageObjectKeys: uploadedAttachments.map((a) => a.storageObjectKey),
        })
      } catch {
        // Best-effort — the error returned below is what the user needs to see.
      }
    }
    return {
      ok: false,
      stage: 'save',
      message:
        'Something went wrong while submitting your complaint. Please check your connection and try again.',
    }
  }
}
