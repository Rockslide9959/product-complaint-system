import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Complaint } from '@/schemas/complaint.schema'
import {
  complaintStatusLabels,
  complaintStatusSchema,
  complaintStatusValues,
  priorityLabels,
  prioritySchema,
  priorityValues,
} from '@/schemas/enums'
import { internalAssessmentSchema } from '@/schemas/internalAssessment.schema'
import { DetailCard, InfoGrid, InfoRow } from '@/components/ui/DetailCard'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { PriorityBadge } from '@/components/ui/PriorityBadge'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { TextAreaField } from '@/components/ui/TextAreaField'
import { SelectField } from '@/components/ui/SelectField'
import { useStaffAuth } from '@/features/auth/useStaffAuth'
import { saveInternalManagement } from '@/lib/firestore/complaintDetail'
import { diffInternalManagement } from '../historyDiff'

const formSchema = z.object({
  status: complaintStatusSchema,
  priority: prioritySchema,
  internalAssessment: internalAssessmentSchema,
})

type FormValues = z.infer<typeof formSchema>

const statusOptions = complaintStatusValues.map((value) => ({
  value,
  label: complaintStatusLabels[value],
}))
const priorityOptions = priorityValues.map((value) => ({
  value,
  label: priorityLabels[value],
}))

function toDefaults(complaint: Complaint): FormValues {
  return {
    status: complaint.status,
    priority: complaint.priority,
    internalAssessment: {
      assignedStaffUid: complaint.internalAssessment.assignedStaffUid ?? '',
      assignedStaffName: complaint.internalAssessment.assignedStaffName ?? '',
      assignedDepartment: complaint.internalAssessment.assignedDepartment ?? '',
      initialAssessment: complaint.internalAssessment.initialAssessment ?? '',
      immediateActionTaken: complaint.internalAssessment.immediateActionTaken ?? '',
      supportProvided: complaint.internalAssessment.supportProvided ?? '',
      internalNotes: complaint.internalAssessment.internalNotes ?? '',
    },
  }
}

export function InternalManagementSection({ complaint }: { complaint: Complaint }) {
  const { staffProfile } = useStaffAuth()
  const [isEditing, setIsEditing] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: toDefaults(complaint),
  })

  function startEditing() {
    reset(toDefaults(complaint))
    setSaveError(null)
    setIsEditing(true)
  }

  function assignToMe() {
    if (!staffProfile) return
    setValue('internalAssessment.assignedStaffUid', staffProfile.uid)
    setValue('internalAssessment.assignedStaffName', staffProfile.displayName)
  }

  async function onSave(values: FormValues) {
    if (!staffProfile) return
    setSaveError(null)
    const events = diffInternalManagement(
      {
        status: complaint.status,
        priority: complaint.priority,
        internalAssessment: complaint.internalAssessment,
      },
      values,
      { uid: staffProfile.uid, displayName: staffProfile.displayName },
    )
    try {
      await saveInternalManagement(complaint.id, values, events)
      setIsEditing(false)
    } catch {
      setSaveError('Could not save changes. Please try again.')
    }
  }

  if (!isEditing) {
    const ia = complaint.internalAssessment
    return (
      <DetailCard
        title="Internal management"
        action={
          <Button variant="secondary" onClick={startEditing}>
            Edit
          </Button>
        }
      >
        <div className="mb-3 flex gap-2">
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
        </div>
        <InfoGrid>
          <InfoRow
            label="Assigned to"
            value={[ia.assignedStaffName, ia.assignedDepartment]
              .filter(Boolean)
              .join(' / ')}
          />
          <InfoRow label="Initial assessment" value={ia.initialAssessment} />
          <InfoRow label="Immediate action taken" value={ia.immediateActionTaken} />
          <InfoRow label="Support provided" value={ia.supportProvided} />
          <InfoRow label="Internal notes" value={ia.internalNotes} />
        </InfoGrid>
      </DetailCard>
    )
  }

  return (
    <DetailCard title="Internal management">
      <form onSubmit={handleSubmit(onSave)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Status"
            required
            options={statusOptions}
            error={errors.status?.message}
            {...register('status')}
          />
          <SelectField
            label="Priority"
            required
            options={priorityOptions}
            error={errors.priority?.message}
            {...register('priority')}
          />
        </div>

        <div>
          <div className="flex items-end gap-2">
            <TextField
              label="Assigned staff member"
              className="flex-1"
              error={errors.internalAssessment?.assignedStaffName?.message}
              {...register('internalAssessment.assignedStaffName')}
            />
            <Button type="button" variant="secondary" onClick={assignToMe}>
              Assign to me
            </Button>
          </div>
        </div>
        <TextField
          label="Assigned department"
          error={errors.internalAssessment?.assignedDepartment?.message}
          {...register('internalAssessment.assignedDepartment')}
        />
        <TextAreaField
          label="Initial assessment"
          rows={3}
          error={errors.internalAssessment?.initialAssessment?.message}
          {...register('internalAssessment.initialAssessment')}
        />
        <TextAreaField
          label="Immediate action taken"
          rows={3}
          error={errors.internalAssessment?.immediateActionTaken?.message}
          {...register('internalAssessment.immediateActionTaken')}
        />
        <TextAreaField
          label="Support provided"
          rows={3}
          error={errors.internalAssessment?.supportProvided?.message}
          {...register('internalAssessment.supportProvided')}
        />
        <TextAreaField
          label="Internal notes"
          rows={3}
          hint="Not visible to the customer"
          error={errors.internalAssessment?.internalNotes?.message}
          {...register('internalAssessment.internalNotes')}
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
