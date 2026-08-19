import { useEffect } from 'react'
import { Controller, useFormContext, useWatch } from 'react-hook-form'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'
import { complaintCategoryLabels, complaintCategoryValues } from '@/schemas/enums'
import { TextField } from '@/components/ui/TextField'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { SelectField } from '@/components/ui/SelectField'
import { RadioGroupField } from '@/components/ui/RadioGroupField'
import { EvidenceLinksField } from './EvidenceLinksField'
import { SupportingEvidenceField } from './SupportingEvidenceField'
import type { AttachmentDraft } from './attachmentDraft'

const categoryOptions = complaintCategoryValues.map((value) => ({
  value,
  label: complaintCategoryLabels[value],
}))

const YES_NO_OPTIONS = [
  { value: 'true', label: 'Yes' },
  { value: 'false', label: 'No' },
]

interface StepComplaintProps {
  attachments: AttachmentDraft[]
  onAddAttachments: (drafts: AttachmentDraft[]) => void
  onRemoveAttachment: (id: string) => void
}

export function StepComplaint({
  attachments,
  onAddAttachments,
  onRemoveAttachment,
}: StepComplaintProps) {
  const {
    register,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext<ComplaintSubmission>()

  // useWatch (not the watch() method) is what RHF recommends for reactively
  // showing/hiding JSX based on a field's value.
  const injuryOccurred = useWatch({ control, name: 'complaint.injuryOccurred' })
  const today = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    if (!injuryOccurred && getValues('complaint.injuryExplanation')) {
      setValue('complaint.injuryExplanation', '')
    }
  }, [injuryOccurred, getValues, setValue])

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">What happened?</h2>
        <p className="mt-1 text-sm text-slate-600">
          Give us as much detail as you can so we can investigate properly.
        </p>
      </div>

      <TextAreaField
        label="Describe the issue"
        required
        rows={5}
        hint="At least 20 characters"
        error={errors.complaint?.summary?.message}
        {...register('complaint.summary')}
      />
      <SelectField
        label="Complaint category"
        required
        options={categoryOptions}
        error={errors.complaint?.category ? 'Please select a category' : undefined}
        {...register('complaint.category')}
      />
      <TextField
        label="Date the issue was discovered"
        type="date"
        required
        max={today}
        error={errors.complaint?.dateIssueDiscovered?.message}
        {...register('complaint.dateIssueDiscovered')}
      />
      <TextField
        label="Quantity affected"
        type="number"
        inputMode="numeric"
        min={1}
        hint="Optional"
        error={errors.complaint?.quantityAffected?.message}
        {...register('complaint.quantityAffected')}
      />

      <Controller
        control={control}
        name="complaint.productStillUsable"
        render={({ field }) => (
          <RadioGroupField
            legend="Can the product still be used?"
            required
            options={YES_NO_OPTIONS}
            registration={{
              name: field.name,
              onBlur: field.onBlur,
              ref: field.ref,
              onChange: (event) => field.onChange(event.target.value === 'true'),
            }}
            error={
              errors.complaint?.productStillUsable ? 'Please choose an option' : undefined
            }
          />
        )}
      />

      <Controller
        control={control}
        name="complaint.injuryOccurred"
        render={({ field }) => (
          <RadioGroupField
            legend="Was anyone injured?"
            required
            options={YES_NO_OPTIONS}
            registration={{
              name: field.name,
              onBlur: field.onBlur,
              ref: field.ref,
              onChange: (event) => field.onChange(event.target.value === 'true'),
            }}
            error={
              errors.complaint?.injuryOccurred ? 'Please choose an option' : undefined
            }
          />
        )}
      />

      {injuryOccurred && (
        <TextAreaField
          label="Please describe the injury"
          required
          rows={3}
          error={errors.complaint?.injuryExplanation?.message}
          {...register('complaint.injuryExplanation')}
        />
      )}

      <EvidenceLinksField />

      <SupportingEvidenceField
        attachments={attachments}
        onAdd={onAddAttachments}
        onRemove={onRemoveAttachment}
      />
    </div>
  )
}
