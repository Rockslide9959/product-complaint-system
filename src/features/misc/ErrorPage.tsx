export default function ErrorPage() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-semibold text-slate-900">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-600">
        An unexpected error occurred. Please try reloading the page.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md bg-brand-primary px-5 text-sm font-medium text-white hover:bg-brand-primary-hover"
      >
        Reload page
      </button>
    </div>
  )
}
