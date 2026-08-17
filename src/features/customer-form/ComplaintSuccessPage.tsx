import { Link, Navigate, useParams } from 'react-router-dom'
import { branding } from '@/config/branding'
import { isValidComplaintReference } from '@/lib/referenceNumber'

export default function ComplaintSuccessPage() {
  const { reference } = useParams<{ reference: string }>()

  if (!reference || !isValidComplaintReference(reference)) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-7 w-7 text-green-600"
          aria-hidden="true"
        >
          <path
            d="M5 13l4 4L19 7"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <h1 className="mt-4 text-2xl font-semibold text-slate-900">Complaint submitted</h1>
      <p className="mt-2 text-sm text-slate-600">
        Thank you for letting us know. Our team will review your complaint and contact you
        using your preferred contact method.
      </p>

      <div className="mt-6 w-full rounded-md border border-slate-200 bg-slate-50 p-4">
        <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
          Your reference number
        </p>
        <p className="mt-1 font-mono text-lg font-semibold text-slate-900">{reference}</p>
        <p className="mt-1 text-xs text-slate-500">
          Please save this number — you will need it if you contact us about this
          complaint.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          to="/complaint/new"
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 px-5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Submit another complaint
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand-primary px-5 text-sm font-medium text-white hover:bg-brand-primary-hover"
        >
          Return home
        </Link>
      </div>

      <p className="mt-10 text-xs text-slate-400">
        {branding.companyName} &middot; {branding.supportEmail}
      </p>
    </div>
  )
}
