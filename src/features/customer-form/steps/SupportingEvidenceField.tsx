import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import {
  IMAGE_MIME_TYPES,
  MAX_ATTACHMENT_COUNT,
  MAX_COMBINED_SIZE_BYTES,
  formatFileSize,
} from '@/lib/attachments/constants'
import {
  validateAttachmentCount,
  validateAttachmentFile,
  validateCombinedSize,
} from '@/lib/attachments/validation'
import type { AttachmentDraft } from './attachmentDraft'

function extensionLabel(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.')
  return dotIndex === -1 ? 'FILE' : fileName.slice(dotIndex + 1).toUpperCase()
}

function AttachmentRow({
  draft,
  onRemove,
  disabled,
}: {
  draft: AttachmentDraft
  onRemove: () => void
  disabled?: boolean
}) {
  const isImage = draft.previewUrl !== null

  return (
    <div className="flex items-center gap-3 rounded-md border border-slate-200 p-2.5">
      {isImage ? (
        <img
          src={draft.previewUrl ?? undefined}
          alt=""
          className="h-12 w-12 shrink-0 rounded object-cover"
        />
      ) : (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-slate-100 text-xs font-semibold text-slate-500">
          {extensionLabel(draft.file.name)}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">{draft.file.name}</p>
        <p className="text-sm text-slate-500">
          {extensionLabel(draft.file.name)} · {formatFileSize(draft.file.size)}
        </p>
        {draft.status === 'uploading' && (
          <div
            className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={Math.round(draft.progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Uploading ${draft.file.name}`}
          >
            <div
              className="h-full rounded-full bg-brand-primary transition-[width]"
              style={{ width: `${Math.round(draft.progress * 100)}%` }}
            />
          </div>
        )}
        {draft.status === 'error' && (
          <p role="alert" className="mt-1 text-sm text-red-600">
            Upload failed.
          </p>
        )}
      </div>

      <Button
        type="button"
        variant="secondary"
        aria-label={`Remove ${draft.file.name}`}
        disabled={disabled || draft.status === 'uploading'}
        onClick={onRemove}
      >
        Remove
      </Button>
    </div>
  )
}

interface SupportingEvidenceFieldProps {
  attachments: AttachmentDraft[]
  onAdd: (drafts: AttachmentDraft[]) => void
  onRemove: (id: string) => void
  disabled?: boolean
}

export function SupportingEvidenceField({
  attachments,
  onAdd,
  onRemove,
  disabled,
}: SupportingEvidenceFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileErrors, setFileErrors] = useState<string[]>([])
  const [isValidating, setIsValidating] = useState(false)

  const totalBytes = attachments.reduce((sum, a) => sum + a.file.size, 0)

  function resetInput() {
    if (inputRef.current) inputRef.current.value = ''
  }

  async function handleFilesChosen(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    const incoming = Array.from(fileList)

    const countCheck = validateAttachmentCount(attachments.length + incoming.length)
    if (!countCheck.valid) {
      setFileErrors([countCheck.error ?? 'Too many files selected.'])
      resetInput()
      return
    }

    setIsValidating(true)
    const errors: string[] = []
    const validDrafts: AttachmentDraft[] = []
    let runningTotal = totalBytes

    for (const file of incoming) {
      const result = await validateAttachmentFile(file)
      if (!result.valid) {
        errors.push(result.error ?? `${file.name} could not be added.`)
        continue
      }
      runningTotal += file.size
      validDrafts.push({
        id: crypto.randomUUID(),
        file,
        status: 'pending',
        progress: 0,
        previewUrl: IMAGE_MIME_TYPES.includes(file.type)
          ? URL.createObjectURL(file)
          : null,
      })
    }

    const combinedCheck = validateCombinedSize(runningTotal)
    if (!combinedCheck.valid) {
      for (const draft of validDrafts) {
        if (draft.previewUrl) URL.revokeObjectURL(draft.previewUrl)
      }
      setFileErrors([
        ...errors,
        combinedCheck.error ?? 'Combined attachment size too large.',
      ])
      setIsValidating(false)
      resetInput()
      return
    }

    setFileErrors(errors)
    if (validDrafts.length > 0) onAdd(validDrafts)
    setIsValidating(false)
    resetInput()
  }

  function handleRemove(draft: AttachmentDraft) {
    if (draft.previewUrl) URL.revokeObjectURL(draft.previewUrl)
    onRemove(draft.id)
  }

  const combinedFraction = Math.min(1, totalBytes / MAX_COMBINED_SIZE_BYTES)

  return (
    <div>
      <span className="block text-sm font-medium text-slate-900">
        Supporting evidence
      </span>
      <p className="mt-1 text-sm text-slate-500">
        Optional. Attach up to {MAX_ATTACHMENT_COUNT} photos or documents (.jpg, .jpeg,
        .png, .webp, .pdf, .doc, .docx). Each file can be up to 10 MB, and all attachments
        together can total up to 50 MB.
      </p>

      <label htmlFor="supporting-evidence-input" className="sr-only">
        Choose files to attach
      </label>
      <input
        ref={inputRef}
        id="supporting-evidence-input"
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => void handleFilesChosen(event.target.files)}
      />
      <Button
        type="button"
        variant="secondary"
        className="mt-2"
        disabled={disabled || isValidating || attachments.length >= MAX_ATTACHMENT_COUNT}
        onClick={() => inputRef.current?.click()}
      >
        {isValidating ? 'Checking files…' : '+ Add files'}
      </Button>

      {fileErrors.length > 0 && (
        <ul className="mt-2 space-y-1">
          {fileErrors.map((error, index) => (
            <li key={index} role="alert" className="text-sm text-red-600">
              {error}
            </li>
          ))}
        </ul>
      )}

      {attachments.length > 0 && (
        <div className="mt-3 space-y-2">
          {attachments.map((draft) => (
            <AttachmentRow
              key={draft.id}
              draft={draft}
              disabled={disabled}
              onRemove={() => handleRemove(draft)}
            />
          ))}
        </div>
      )}

      {attachments.length > 0 && (
        <div className="mt-2">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-slate-400"
              style={{ width: `${combinedFraction * 100}%` }}
            />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {formatFileSize(totalBytes)} of {formatFileSize(MAX_COMBINED_SIZE_BYTES)}
          </p>
        </div>
      )}
    </div>
  )
}
