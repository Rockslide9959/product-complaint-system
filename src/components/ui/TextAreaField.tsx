import { forwardRef, useId, type ComponentPropsWithoutRef } from 'react'

interface TextAreaFieldProps extends ComponentPropsWithoutRef<'textarea'> {
  label: string
  error?: string
  hint?: string
}

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextAreaFieldProps>(
  function TextAreaField(
    { label, error, hint, required, id, className, rows = 4, ...rest },
    ref,
  ) {
    const generatedId = useId()
    const fieldId = id ?? generatedId
    const hintId = hint ? `${fieldId}-hint` : undefined
    const errorId = error ? `${fieldId}-error` : undefined

    return (
      <div className={className}>
        <label htmlFor={fieldId} className="block text-sm font-medium text-slate-900">
          {label}
          {required && <span className="text-red-600"> *</span>}
        </label>
        {hint && (
          <p id={hintId} className="mt-1 text-sm text-slate-500">
            {hint}
          </p>
        )}
        <textarea
          ref={ref}
          id={fieldId}
          rows={rows}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
          className={`mt-1.5 block w-full rounded-md border px-3 py-2 text-base text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-primary focus:ring-offset-1 ${
            error ? 'border-red-400' : 'border-slate-300'
          }`}
          {...rest}
        />
        {error && (
          <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-600">
            {error}
          </p>
        )}
      </div>
    )
  },
)
