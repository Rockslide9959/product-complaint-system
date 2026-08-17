import { useFormContext } from 'react-hook-form'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'
import { TextField } from '@/components/ui/TextField'
import { Button } from '@/components/ui/Button'

const MAX_LINKS = 10

export function EvidenceLinksField() {
  const {
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<ComplaintSubmission>()

  const links = watch('complaint.evidenceLinks') ?? []
  const linkErrors = errors.complaint?.evidenceLinks

  function updateLink(index: number, value: string) {
    const next = [...links]
    next[index] = value
    setValue('complaint.evidenceLinks', next, { shouldDirty: true })
  }

  function addLink() {
    if (links.length >= MAX_LINKS) return
    setValue('complaint.evidenceLinks', [...links, ''], { shouldDirty: true })
  }

  function removeLink(index: number) {
    setValue(
      'complaint.evidenceLinks',
      links.filter((_, i) => i !== index),
      { shouldDirty: true, shouldValidate: true },
    )
  }

  return (
    <div>
      <span className="block text-sm font-medium text-slate-900">Evidence links</span>
      <p className="mt-1 text-sm text-slate-500">
        Optional. If you have already shared photos or videos through another service
        (e.g. a photo album or file-sharing link), paste the links here. We cannot accept
        direct file uploads.
      </p>

      <div className="mt-2 space-y-2">
        {links.map((link, index) => {
          const message = Array.isArray(linkErrors)
            ? linkErrors[index]?.message
            : undefined
          return (
            <div key={index} className="flex items-start gap-2">
              <TextField
                label={`Evidence link ${index + 1}`}
                className="flex-1"
                type="url"
                inputMode="url"
                placeholder="https://"
                value={link}
                onChange={(event) => updateLink(index, event.target.value)}
                error={message}
              />
              <Button
                type="button"
                variant="secondary"
                aria-label={`Remove evidence link ${index + 1}`}
                className="mt-7"
                onClick={() => removeLink(index)}
              >
                Remove
              </Button>
            </div>
          )
        })}
      </div>

      {links.length < MAX_LINKS && (
        <Button type="button" variant="secondary" className="mt-3" onClick={addLink}>
          + Add a link
        </Button>
      )}
    </div>
  )
}
