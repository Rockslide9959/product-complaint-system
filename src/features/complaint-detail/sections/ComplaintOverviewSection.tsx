import type { Complaint } from '@/schemas/complaint.schema'
import { complaintCategoryLabels, regionLabels } from '@/schemas/enums'
import { DetailCard, InfoGrid, InfoRow } from '@/components/ui/DetailCard'
import { formatTimestamp } from '@/lib/formatDate'

export function ComplaintOverviewSection({ complaint }: { complaint: Complaint }) {
  return (
    <div className="space-y-4">
      <DetailCard title="Customer details">
        <InfoGrid>
          <InfoRow label="Name" value={complaint.customer.name} />
          <InfoRow label="Email" value={complaint.customer.email} />
          <InfoRow label="Phone" value={complaint.customer.phone} />
          <InfoRow
            label="Preferred contact"
            value={
              complaint.customer.preferredContactMethod === 'email' ? 'Email' : 'Phone'
            }
          />
          <InfoRow label="Company" value={complaint.customer.companyName} />
          <InfoRow
            label="Province / region"
            value={
              complaint.customer.region
                ? regionLabels[complaint.customer.region]
                : undefined
            }
          />
          <InfoRow label="Town / city" value={complaint.customer.location} />
        </InfoGrid>
      </DetailCard>

      <DetailCard title="Product details">
        <InfoGrid>
          <InfoRow label="Product name" value={complaint.product.productName} />
          <InfoRow label="SKU / model" value={complaint.product.skuOrModelNumber} />
          <InfoRow
            label="Batch / lot / serial"
            value={complaint.product.batchLotSerialNumber}
          />
          <InfoRow label="Date of purchase" value={complaint.product.dateOfPurchase} />
          <InfoRow label="Invoice number" value={complaint.product.invoiceNumber} />
          <InfoRow label="Store / location" value={complaint.product.storeOrLocation} />
        </InfoGrid>
      </DetailCard>

      <DetailCard title="Complaint details">
        <InfoGrid>
          <InfoRow
            label="Category"
            value={complaintCategoryLabels[complaint.complaint.category]}
          />
          <InfoRow
            label="Date discovered"
            value={complaint.complaint.dateIssueDiscovered}
          />
          <InfoRow
            label="Quantity affected"
            value={complaint.complaint.quantityAffected?.toString()}
          />
          <InfoRow
            label="Still usable?"
            value={complaint.complaint.productStillUsable ? 'Yes' : 'No'}
          />
          <InfoRow
            label="Anyone injured?"
            value={complaint.complaint.injuryOccurred ? 'Yes' : 'No'}
          />
          {complaint.complaint.injuryOccurred && (
            <InfoRow
              label="Injury details"
              value={complaint.complaint.injuryExplanation}
            />
          )}
        </InfoGrid>
        <div className="mt-3">
          <p className="text-sm text-slate-500">Summary</p>
          <p className="mt-1 text-sm whitespace-pre-wrap text-slate-900">
            {complaint.complaint.summary}
          </p>
        </div>
        {complaint.complaint.evidenceLinks.length > 0 && (
          <div className="mt-3">
            <p className="text-sm text-slate-500">Evidence links</p>
            <ul className="mt-1 space-y-1">
              {complaint.complaint.evidenceLinks.map((link) => (
                <li key={link}>
                  <a
                    href={link}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-sm text-brand-primary break-all hover:underline"
                  >
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DetailCard>

      <p className="text-xs text-slate-400">
        Submitted {formatTimestamp(complaint.submittedAt)}
      </p>
    </div>
  )
}
