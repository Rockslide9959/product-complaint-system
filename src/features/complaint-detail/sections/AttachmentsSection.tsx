import { useState } from 'react'
import type { Complaint } from '@/schemas/complaint.schema'
import type { ComplaintAttachment } from '@/schemas/attachment.schema'
import { DetailCard } from '@/components/ui/DetailCard'
import { Button } from '@/components/ui/Button'
import { IMAGE_MIME_TYPES, formatFileSize } from '@/lib/attachments/constants'
import {
  AttachmentUploadError,
  attachmentStorageService,
} from '@/lib/attachments/neonStorageService'
import { useStaffAuth } from '@/features/auth/useStaffAuth'

function extensionLabel(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.')
  return dotIndex === -1 ? 'FILE' : fileName.slice(dotIndex + 1).toUpperCase()
}

function AttachmentRow({
  complaintId,
  attachment,
}: {
  complaintId: string
  attachment: ComplaintAttachment
}) {
  const { firebaseUser } = useStaffAuth()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const isImage = IMAGE_MIME_TYPES.includes(attachment.contentType)

  async function openAttachment() {
    if (!firebaseUser) return
    setError(null)
    setIsLoading(true)
    try {
      const idToken = await firebaseUser.getIdToken()
      const { downloadUrl } = await attachmentStorageService.presignDownload({
        idToken,
        complaintId,
        storageObjectKey: attachment.storageObjectKey,
      })
      if (isImage) {
        setPreviewUrl((current) => (current ? null : downloadUrl))
      } else {
        window.open(downloadUrl, '_blank', 'noopener,noreferrer')
      }
    } catch (err) {
      setError(
        err instanceof AttachmentUploadError
          ? err.message
          : 'Could not open this attachment. Please try again.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="rounded-md border border-slate-200 p-2.5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-slate-100 text-xs font-semibold text-slate-500">
          {extensionLabel(attachment.originalFileName)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900">
            {attachment.originalFileName}
          </p>
          <p className="text-sm text-slate-500">
            {extensionLabel(attachment.originalFileName)} ·{' '}
            {formatFileSize(attachment.fileSizeBytes)}
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={isLoading}
          onClick={openAttachment}
        >
          {isLoading
            ? 'Loading…'
            : isImage
              ? previewUrl
                ? 'Hide preview'
                : 'Preview'
              : 'Download'}
        </Button>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {previewUrl && (
        <img
          src={previewUrl}
          alt={attachment.originalFileName}
          className="mt-2.5 max-h-80 w-full rounded object-contain"
        />
      )}
    </div>
  )
}

export function AttachmentsSection({ complaint }: { complaint: Complaint }) {
  if (complaint.attachments.length === 0) return null

  return (
    <DetailCard title="Supporting evidence">
      <div className="space-y-2">
        {complaint.attachments.map((attachment) => (
          <AttachmentRow
            key={attachment.storageObjectKey}
            complaintId={complaint.id}
            attachment={attachment}
          />
        ))}
      </div>
    </DetailCard>
  )
}
