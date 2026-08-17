import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Complaint } from '@/schemas/complaint.schema'
import { resolutionSchema, type FinalResolution } from '@/schemas/resolution.schema'
import { resolutionTypeLabels, resolutionTypeValues } from '@/schemas/enums'
import { DetailCard, InfoGrid, InfoRow } from '@/components/ui/DetailCard'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { SelectField } from '@/components/ui/SelectField'
import { useStaffAuth } from '@/features/auth/useStaffAuth'
import { saveResolution } from '@/lib/firestore/complaintDetail'
import { diffResolution } from '../historyDiff'

const resolutionTypeOptions = resolutionTypeValues.map((value) => ({
  value,
  label: resolutionTypeLabels[value],
}))

const acceptedOptions = [
  { value: 'true', label: 'Yes' },
  { value: 'false', label: 'No' },
]

// The form keeps customerAcceptedResolution as a string ('', 'true',
// 'false') so an empty select and a real boolean choice are distinguishable
// — matches the same reasoning as the customer form's yes/no radios.
const resolutionFormSchema = resolutionSchema
  .omit({ customerAcceptedResolution: true })
  .extend({ customerAcceptedResolution: z.enum(['', 'true', 'false']) })

type ResolutionFormValues = z.infer<typeof resolutionFormSchema>

function toDefaults(resolution: FinalResolution): ResolutionFormValues {
  return {
    resolutionSummary: resolution.resolutionSummary ?? '',
    resolutionType: resolution.resolutionType,
    customerAcceptedResolution:
      resolution.customerAcceptedResolution === undefined
        ? ''
        : resolution.customerAcceptedResolution
          ? 'true'
          : 'false',
    resolutionDate: resolution.resolutionDate ?? '',
    resolvedBy: resolution.resolvedBy ?? '',
    closingComments: resolution.closingComments ?? '',
  }
}

function toStoredResolution(values: ResolutionFormValues): FinalResolution {
  return {
    resolutionSummary: values.resolutionSummary,
    resolutionType: values.resolutionType,
    customerAcceptedResolution:
      values.customerAcceptedResolution === ''
        ? undefined
        : values.customerAcceptedResolution === 'true',
    resolutionDate: values.resolutionDate,
    resolvedBy: values.resolvedBy,
    closingComments: values.closingComments,
  }
}

export function ResolutionSection({ complaint }: { complaint: Complaint }) {
  const { staffProfile } = useStaffAuth()
  const [isEditing, setIsEditing] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ResolutionFormValues>({
    resolver: zodResolver(resolutionFormSchema),
    defaultValues: toDefaults(complaint.resolution),
  })

  function startEditing() {
    reset(toDefaults(complaint.resolution))
    setSaveError(null)
    setIsEditing(true)
  }

  async function onSave(values: ResolutionFormValues) {
    if (!staffProfile) return
    setSaveError(null)
    const stored = toStoredResolution(values)
    const events = diffResolution(complaint.resolution, stored, {
      uid: staffProfile.uid,
      displayName: staffProfile.displayName,
    })
    try {
      await saveResolution(complaint.id, stored, events)
      setIsEditing(false)
    } catch {
      setSaveError('Could not save changes. Please try again.')
    }
  }

  const res = complaint.resolution
  const hasResolution = Object.keys(res).length > 0

  if (!isEditing) {
    return (
      <DetailCard
        title="Final resolution"
        action={
          <Button variant="secondary" onClick={startEditing}>
            {hasResolution ? 'Edit' : 'Add resolution'}
          </Button>
        }
      >
        {hasResolution ? (
          <InfoGrid>
            <InfoRow
              label="Resolution type"
              value={
                res.resolutionType ? resolutionTypeLabels[res.resolutionType] : undefined
              }
            />
            <InfoRow label="Summary" value={res.resolutionSummary} />
            <InfoRow
              label="Customer accepted?"
              value={
                res.customerAcceptedResolution === undefined
                  ? undefined
                  : res.customerAcceptedResolution
                    ? 'Yes'
                    : 'No'
              }
            />
            <InfoRow label="Resolution date" value={res.resolutionDate} />
            <InfoRow label="Resolved by" value={res.resolvedBy} />
            <InfoRow label="Closing comments" value={res.closingComments} />
          </InfoGrid>
        ) : (
          <p className="text-sm text-slate-500">No resolution recorded yet.</p>
        )}
      </DetailCard>
    )
  }

  return (
    <DetailCard title="Final resolution">
      <form onSubmit={handleSubmit(onSave)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Resolution type"
            options={resolutionTypeOptions}
            error={errors.resolutionType?.message}
            {...register('resolutionType')}
          />
          <Controller
            control={control}
            name="customerAcceptedResolution"
            render={({ field }) => (
              <SelectField
                label="Customer accepted resolution?"
                placeholder="Not yet determined"
                options={acceptedOptions}
                error={errors.customerAcceptedResolution?.message}
                name={field.name}
                onBlur={field.onBlur}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>
        <TextAreaField
          label="Resolution summary"
          rows={3}
          error={errors.resolutionSummary?.message}
          {...register('resolutionSummary')}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Resolution date"
            type="date"
            error={errors.resolutionDate?.message}
            {...register('resolutionDate')}
          />
          <TextField
            label="Resolved by"
            error={errors.resolvedBy?.message}
            {...register('resolvedBy')}
          />
        </div>
        <TextAreaField
          label="Closing comments"
          rows={2}
          error={errors.closingComments?.message}
          {...register('closingComments')}
        />

        {saveError && (
          <p role="alert" className="text-sm text-red-600">
            {saveError}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" type="button" onClick={() => setIsEditing(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </DetailCard>
  )
}
