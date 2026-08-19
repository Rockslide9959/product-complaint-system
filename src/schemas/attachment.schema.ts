import { z } from 'zod'
import { Timestamp } from 'firebase/firestore'
import { ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES } from '@/lib/attachments/constants'

/**
 * Supporting-evidence attachment metadata as stored in and read back from
 * Firestore, embedded on the parent complaint document (see
 * complaint.schema.ts). The actual file bytes live in Neon Object Storage —
 * storageObjectKey is a server-generated pointer to that object, never the
 * customer's original filename (see docs on NeonObjectStorageService).
 */
export const complaintAttachmentSchema = z.object({
  originalFileName: z.string().trim().min(1).max(255),
  storageObjectKey: z
    .string()
    .trim()
    .min(1)
    .max(512)
    .regex(
      /^complaints\/[^/]+\/[0-9a-f-]{36}\.[a-z0-9]+$/,
      'Storage object key must match the expected complaints/{complaintId}/{uuid}.{ext} shape',
    ),
  contentType: z.enum(ALLOWED_MIME_TYPES as [string, ...string[]]),
  fileSizeBytes: z.number().int().min(1).max(MAX_FILE_SIZE_BYTES),
  uploadedAtUtc: z.instanceof(Timestamp),
  uploadedByUserId: z.string().trim().min(1).max(128),
})

export type ComplaintAttachment = z.infer<typeof complaintAttachmentSchema>
