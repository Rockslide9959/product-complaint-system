import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Complaint } from '@/schemas/complaint.schema'
import {
  factoryResponseSchema,
  type FactoryResponse,
} from '@/schemas/factoryResponse.schema'
import type { ComplaintConfirmed } from '@/schemas/enums'
import { DetailCard, InfoGrid, InfoRow } from '@/components/ui/DetailCard'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { SelectField } from '@/components/ui/SelectField'
import { useStaffAuth } from '@/features/auth/useStaffAuth'
import { saveFactoryResponse } from '@/lib/firestore/complaintDetail'
import { diffFactoryResponse } from '../historyDiff'

const confirmedOptions = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'inconclusive', label: 'Inconclusive' },
]

const confirmedLabels: Record<ComplaintConfirmed, string> = {
  yes: 'Yes',
  no: 'No',
  inconclusive: 'Inconclusive',
}

function toDefaults(factoryResponse: FactoryResponse): FactoryResponse {
  return {
    factoryName: factoryResponse.factoryName ?? '',
    factoryContactPerson: factoryResponse.factoryContactPerson ?? '',
    factoryResponseDate: factoryResponse.factoryResponseDate ?? '',
    investigationSummary: factoryResponse.investigationSummary ?? '',
    rootCause: factoryResponse.rootCause ?? '',
    complaintConfirmed: factoryResponse.complaintConfirmed,
    correctiveAction: factoryResponse.correctiveAction ?? '',
    preventiveAction: factoryResponse.preventiveAction ?? '',
    capaReferenceNumber: factoryResponse.capaReferenceNumber ?? '',
    recommendedResolution: factoryResponse.recommendedResolution ?? '',
    additionalComments: factoryResponse.additionalComments ?? '',
  }
}

/**
 * This section's fields mirror schemas/factoryResponse.schema.ts exactly
 * and nothing else in the app depends on their shape — if the business
 * changes what "factory response" means, this file (plus the schema and
 * the matching block in firestore.rules) is the only place to update.
 */
export function FactoryResponseSection({ complaint }: { complaint: Complaint }) {
  const { staffProfile } = useStaffAuth()
  const [isEditing, setIsEditing] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FactoryResponse>({
    resolver: zodResolver(factoryResponseSchema),
    defaultValues: toDefaults(complaint.factoryResponse),
  })

  function startEditing() {
    reset(toDefaults(complaint.factoryResponse))
    setSaveError(null)
    setIsEditing(true)
  }

  async function onSave(values: FactoryResponse) {
    if (!staffProfile) return
    setSaveError(null)
    const events = diffFactoryResponse(complaint.factoryResponse, values, {
      uid: staffProfile.uid,
      displayName: staffProfile.displayName,
    })
    try {
      await saveFactoryResponse(complaint.id, values, events)
      setIsEditing(false)
    } catch {
      setSaveError('Could not save changes. Please try again.')
    }
  }

  const fr = complaint.factoryResponse
  const hasAnyResponse = Object.keys(fr).length > 0

  if (!isEditing) {
    return (
      <DetailCard
        title="Factory response"
        action={
          <Button variant="secondary" onClick={startEditing}>
            {hasAnyResponse ? 'Edit' : 'Add response'}
          </Button>
        }
      >
        {hasAnyResponse ? (
          <InfoGrid>
            <InfoRow label="Factory / manufacturer" value={fr.factoryName} />
            <InfoRow label="Factory contact" value={fr.factoryContactPerson} />
            <InfoRow label="Response date" value={fr.factoryResponseDate} />
            <InfoRow
              label="Complaint confirmed"
              value={
                fr.complaintConfirmed ? confirmedLabels[fr.complaintConfirmed] : undefined
              }
            />
            <InfoRow label="Investigation summary" value={fr.investigationSummary} />
            <InfoRow label="Root cause" value={fr.rootCause} />
            <InfoRow label="Corrective action" value={fr.correctiveAction} />
            <InfoRow label="Preventive action" value={fr.preventiveAction} />
            <InfoRow label="CAPA reference number" value={fr.capaReferenceNumber} />
            <InfoRow label="Recommended resolution" value={fr.recommendedResolution} />
            <InfoRow label="Additional comments" value={fr.additionalComments} />
          </InfoGrid>
        ) : (
          <p className="text-sm text-slate-500">No factory response recorded yet.</p>
        )}
      </DetailCard>
    )
  }

  return (
    <DetailCard title="Factory response">
      <form onSubmit={handleSubmit(onSave)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Factory / manufacturer name"
            error={errors.factoryName?.message}
            {...register('factoryName')}
          />
          <TextField
            label="Factory contact person"
            error={errors.factoryContactPerson?.message}
            {...register('factoryContactPerson')}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Factory response date"
            type="date"
            error={errors.factoryResponseDate?.message}
            {...register('factoryResponseDate')}
          />
          <SelectField
            label="Complaint confirmed"
            options={confirmedOptions}
            error={errors.complaintConfirmed?.message}
            {...register('complaintConfirmed')}
          />
        </div>
        <TextAreaField
          label="Investigation summary"
          rows={3}
          error={errors.investigationSummary?.message}
          {...register('investigationSummary')}
        />
        <TextAreaField
          label="Root cause"
          rows={2}
          error={errors.rootCause?.message}
          {...register('rootCause')}
        />
        <TextAreaField
          label="Corrective action"
          rows={2}
          error={errors.correctiveAction?.message}
          {...register('correctiveAction')}
        />
        <TextAreaField
          label="Preventive action"
          rows={2}
          error={errors.preventiveAction?.message}
          {...register('preventiveAction')}
        />
        <TextField
          label="CAPA reference number"
          error={errors.capaReferenceNumber?.message}
          {...register('capaReferenceNumber')}
        />
        <TextAreaField
          label="Recommended resolution"
          rows={2}
          error={errors.recommendedResolution?.message}
          {...register('recommendedResolution')}
        />
        <TextAreaField
          label="Additional factory comments"
          rows={2}
          error={errors.additionalComments?.message}
          {...register('additionalComments')}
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
