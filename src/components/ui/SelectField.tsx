import { forwardRef, useId, type ComponentPropsWithoutRef } from 'react'

interface SelectOption {
  value: string
  label: string
}

interface SelectFieldProps extends ComponentPropsWithoutRef<'select'> {
  label: string
  error?: string
  hint?: string
  options: SelectOption[]
  placeholder?: string
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(
  function SelectField(
    { label, error, hint, required, id, className, options, placeholder, value, ...rest },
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
        <select
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
          {...(value === undefined ? { defaultValue: '' } : { value })}
          className={`mt-1.5 block min-h-11 w-full rounded-md border bg-white px-3 py-2 text-base text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-primary focus:ring-offset-1 ${
            error ? 'border-red-400' : 'border-slate-300'
          }`}
          {...rest}
        >
          <option value="" disabled>
            {placeholder ?? 'Select an option'}
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {error && (
          <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-600">
            {error}
          </p>
        )}
      </div>
    )
  },
)
