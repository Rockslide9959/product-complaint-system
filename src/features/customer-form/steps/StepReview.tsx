import { useFormContext } from 'react-hook-form'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'
import {
  complaintCategoryLabels,
  preferredContactMethodSchema,
  regionLabels,
} from '@/schemas/enums'
import { branding } from '@/config/branding'
import { CheckboxField } from '@/components/ui/CheckboxField'
import { formatFileSize } from '@/lib/attachments/constants'
import type { AttachmentDraft } from './attachmentDraft'

interface SummaryRow {
  label: string
  value: string
}

function SummarySection({
  title,
  rows,
  onEdit,
}: {
  title: string
  rows: SummaryRow[]
  onEdit: () => void
}) {
  return (
    <div className="rounded-md border border-slate-200 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="text-sm font-medium text-brand-primary hover:underline"
        >
          Edit
        </button>
      </div>
      <dl className="mt-2 space-y-1">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col sm:flex-row sm:gap-2">
            <dt className="text-sm text-slate-500 sm:w-40 sm:shrink-0">{row.label}</dt>
            <dd className="text-sm break-words text-slate-900">{row.value || '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

interface StepReviewProps {
  onEditStep: (step: number) => void
  attachments: AttachmentDraft[]
}

export function StepReview({ onEditStep, attachments }: StepReviewProps) {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<ComplaintSubmission>()

  const values = watch()

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Review and submit</h2>
        <p className="mt-1 text-sm text-slate-600">
          Please check your information carefully before submitting.
        </p>
      </div>

      <SummarySection
        title="Your details"
        onEdit={() => onEditStep(1)}
        rows={[
          { label: 'Name', value: values.customer?.name ?? '' },
          { label: 'Email', value: values.customer?.email ?? '' },
          { label: 'Phone', value: values.customer?.phone ?? '' },
          {
            label: 'Preferred contact',
            value:
              values.customer?.preferredContactMethod &&
              preferredContactMethodSchema.safeParse(
                values.customer.preferredContactMethod,
              ).success
                ? values.customer.preferredContactMethod === 'email'
                  ? 'Email'
                  : 'Phone'
                : '',
          },
          { label: 'Company', value: values.customer?.companyName ?? '' },
          {
            label: 'Province / region',
            value: values.customer?.region ? regionLabels[values.customer.region] : '',
          },
          { label: 'Town / city', value: values.customer?.location ?? '' },
        ]}
      />

      <SummarySection
        title="Product details"
        onEdit={() => onEditStep(2)}
        rows={[
          { label: 'Product name', value: values.product?.productName ?? '' },
          { label: 'SKU / model', value: values.product?.skuOrModelNumber ?? '' },
          {
            label: 'Batch / lot / serial',
            value: values.product?.batchLotSerialNumber ?? '',
          },
          { label: 'Date of purchase', value: values.product?.dateOfPurchase ?? '' },
          { label: 'Invoice number', value: values.product?.invoiceNumber ?? '' },
          { label: 'Store / location', value: values.product?.storeOrLocation ?? '' },
        ]}
      />

      <SummarySection
        title="Complaint details"
        onEdit={() => onEditStep(3)}
        rows={[
          { label: 'Summary', value: values.complaint?.summary ?? '' },
          {
            label: 'Category',
            value: values.complaint?.category
              ? complaintCategoryLabels[values.complaint.category]
              : '',
          },
          {
            label: 'Date discovered',
            value: values.complaint?.dateIssueDiscovered ?? '',
          },
          {
            label: 'Quantity affected',
            value: values.complaint?.quantityAffected
              ? String(values.complaint.quantityAffected)
              : '',
          },
          {
            label: 'Still usable?',
            value:
              values.complaint?.productStillUsable === undefined
                ? ''
                : values.complaint.productStillUsable
                  ? 'Yes'
                  : 'No',
          },
          {
            label: 'Anyone injured?',
            value:
              values.complaint?.injuryOccurred === undefined
                ? ''
                : values.complaint.injuryOccurred
                  ? 'Yes'
                  : 'No',
          },
          {
            label: 'Evidence links',
            value: (values.complaint?.evidenceLinks ?? []).filter(Boolean).join(', '),
          },
        ]}
      />

      <div className="rounded-md border border-slate-200 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Supporting evidence</h3>
          <button
            type="button"
            onClick={() => onEditStep(3)}
            className="text-sm font-medium text-brand-primary hover:underline"
          >
            Edit
          </button>
        </div>
        {attachments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No files attached.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {attachments.map((draft) => (
              <li key={draft.id} className="text-sm text-slate-900">
                {draft.file.name}{' '}
                <span className="text-slate-500">
                  ({formatFileSize(draft.file.size)})
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-900">Privacy and consent</h3>
        <p className="mt-1 text-sm text-slate-600">{branding.legal.consentText}</p>
      </div>

      <CheckboxField
        label="I confirm the information provided above is accurate to the best of my knowledge."
        error={errors.consentConfirmed?.message}
        {...register('consentConfirmed')}
      />
    </div>
  )
}
