interface PlaceholderPageProps {
  title: string
  description: string
}

/** Temporary stand-in used while a feature is being built out in a later stage. */
export default function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-600">{description}</p>
    </div>
  )
}
