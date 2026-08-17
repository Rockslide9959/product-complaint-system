import { Link } from 'react-router-dom'
import type { Complaint } from '@/schemas/complaint.schema'
import { complaintCategoryLabels } from '@/schemas/enums'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { PriorityBadge } from '@/components/ui/PriorityBadge'
import { formatTimestamp } from '@/lib/formatDate'

interface ComplaintListProps {
  complaints: Complaint[]
}

export function ComplaintList({ complaints }: ComplaintListProps) {
  if (complaints.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm text-slate-600">No complaints match your filters.</p>
      </div>
    )
  }

  return (
    <>
      {/* Table — medium screens and up */}
      <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white sm:block">
        <table className="w-full min-w-[720px] divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium text-slate-600">
                Reference
              </th>
              <th scope="col" className="px-4 py-2 font-medium text-slate-600">
                Customer
              </th>
              <th scope="col" className="px-4 py-2 font-medium text-slate-600">
                Product
              </th>
              <th scope="col" className="px-4 py-2 font-medium text-slate-600">
                Category
              </th>
              <th scope="col" className="px-4 py-2 font-medium text-slate-600">
                Status
              </th>
              <th scope="col" className="px-4 py-2 font-medium text-slate-600">
                Priority
              </th>
              <th scope="col" className="px-4 py-2 font-medium text-slate-600">
                Submitted
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {complaints.map((complaint) => (
              <tr key={complaint.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5">
                  <Link
                    to={`/staff/complaints/${complaint.id}`}
                    className="font-medium text-brand-primary hover:underline"
                  >
                    {complaint.referenceNumber}
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-slate-700">{complaint.customer.name}</td>
                <td className="px-4 py-2.5 text-slate-700">
                  {complaint.product.productName}
                </td>
                <td className="px-4 py-2.5 text-slate-700">
                  {complaintCategoryLabels[complaint.complaint.category]}
                </td>
                <td className="px-4 py-2.5">
                  <StatusBadge status={complaint.status} />
                </td>
                <td className="px-4 py-2.5">
                  <PriorityBadge priority={complaint.priority} />
                </td>
                <td className="px-4 py-2.5 text-slate-500">
                  {formatTimestamp(complaint.submittedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cards — small screens */}
      <div className="space-y-3 sm:hidden">
        {complaints.map((complaint) => (
          <Link
            key={complaint.id}
            to={`/staff/complaints/${complaint.id}`}
            className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-slate-300"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium text-brand-primary">
                {complaint.referenceNumber}
              </span>
              <PriorityBadge priority={complaint.priority} />
            </div>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {complaint.customer.name}
            </p>
            <p className="text-sm text-slate-600">{complaint.product.productName}</p>
            <div className="mt-2 flex items-center justify-between">
              <StatusBadge status={complaint.status} />
              <span className="text-xs text-slate-500">
                {formatTimestamp(complaint.submittedAt)}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </>
  )
}
