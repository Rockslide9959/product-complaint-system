/** Shown briefly while a lazy-loaded route's code is being fetched (see router.tsx). */
export default function RouteLoadingFallback() {
  return (
    <div className="flex min-h-full items-center justify-center py-24">
      <p className="text-sm text-slate-500">Loading…</p>
    </div>
  )
}
