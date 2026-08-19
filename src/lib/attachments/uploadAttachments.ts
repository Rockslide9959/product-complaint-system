import { Timestamp } from 'firebase/firestore'
import type { ComplaintAttachment } from '@/schemas/attachment.schema'
import { ALLOWED_ATTACHMENT_TYPES } from './constants'
import { validateAttachmentFile } from './validation'
import { sanitizeFileName } from './fileUtils'
import {
  attachmentStorageService,
  type IAttachmentStorageService,
} from './neonStorageService'

function mimeTypeForExtension(extension: string): string {
  const match = ALLOWED_ATTACHMENT_TYPES.find((t) => t.extension === extension)
  if (!match) throw new Error(`No known MIME type for extension "${extension}"`)
  return match.mimeType
}

export interface UploadAttachmentsParams {
  files: File[]
  complaintId: string
  uploaderUid: string
  idToken: string
  onFileProgress?: (fileIndex: number, fractionComplete: number) => void
  storageService?: IAttachmentStorageService
}

/**
 * Uploads every selected file (sequentially — simpler to reason about and
 * to clean up correctly than a concurrent batch, and evidence submissions
 * are small enough in practice that this isn't a meaningful UX cost),
 * confirming each one's real content server-side before trusting it, and
 * returns the Firestore-ready metadata array.
 *
 * If any file fails at any step, every object successfully uploaded so far
 * in this call is deleted from Neon Object Storage before the error is
 * thrown, so a failed complaint submission never leaves orphaned files
 * with no corresponding complaint record for the user to end up half-billed
 * for (there's nothing billed here, but the same "don't leave partial
 * state behind" principle applies).
 */
export async function uploadAttachments({
  files,
  complaintId,
  uploaderUid,
  idToken,
  onFileProgress,
  storageService = attachmentStorageService,
}: UploadAttachmentsParams): Promise<ComplaintAttachment[]> {
  const attachments: ComplaintAttachment[] = []
  const uploadedKeys: string[] = []

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!
      const validation = await validateAttachmentFile(file)
      if (!validation.valid || !validation.extension) {
        throw new Error(validation.error ?? 'This file could not be uploaded.')
      }

      const contentType = mimeTypeForExtension(validation.extension)

      const { uploadUrl, storageObjectKey } = await storageService.presignUpload({
        idToken,
        complaintId,
        contentType,
        sizeBytes: file.size,
      })

      await storageService.uploadFile({
        uploadUrl,
        file,
        contentType,
        onProgress: (fraction) => onFileProgress?.(i, fraction),
      })
      uploadedKeys.push(storageObjectKey)

      await storageService.confirmUpload({ idToken, storageObjectKey })

      attachments.push({
        originalFileName: sanitizeFileName(file.name),
        storageObjectKey,
        contentType,
        fileSizeBytes: file.size,
        uploadedAtUtc: Timestamp.now(),
        uploadedByUserId: uploaderUid,
      })
    }
  } catch (error) {
    await storageService.cleanup({ idToken, storageObjectKeys: uploadedKeys })
    throw error
  }

  return attachments
}
