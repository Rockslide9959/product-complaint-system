import { Link } from 'react-router-dom'
import { branding } from '@/config/branding'

export default function HomePage() {
  return (
    <div className="flex min-h-full flex-col bg-white">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <span className="text-lg font-semibold text-slate-900">
            {branding.companyName}
          </span>
          <Link
            to="/staff/login"
            className="text-sm font-medium text-slate-500 hover:text-slate-700"
          >
            Staff sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          {branding.productName}
        </h1>
        <p className="mt-4 max-w-xl text-base text-slate-600">
          If you have experienced a problem with one of our products, please let us know.
          Your complaint will be reviewed by our team and we will keep you informed of the
          outcome.
        </p>
        <Link
          to="/complaint/new"
          className="mt-8 inline-flex min-h-12 items-center justify-center rounded-md bg-brand-primary px-6 text-base font-medium text-white shadow-sm transition-colors hover:bg-brand-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
        >
          Start a complaint
        </Link>
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        {branding.companyName} &middot; {branding.supportEmail}
      </footer>
    </div>
  )
}
