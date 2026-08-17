import { forwardRef, useId, type ComponentPropsWithoutRef, type ReactNode } from 'react'

interface CheckboxFieldProps extends Omit<ComponentPropsWithoutRef<'input'>, 'type'> {
  label: ReactNode
  error?: string
}

export const CheckboxField = forwardRef<HTMLInputElement, CheckboxFieldProps>(
  function CheckboxField({ label, error, id, className, ...rest }, ref) {
    const generatedId = useId()
    const fieldId = id ?? generatedId
    const errorId = error ? `${fieldId}-error` : undefined

    return (
      <div className={className}>
        <label
          htmlFor={fieldId}
          className="flex cursor-pointer items-start gap-3 rounded-md border border-slate-300 p-3 has-[:checked]:border-brand-primary has-[:checked]:bg-blue-50"
        >
          <input
            ref={ref}
            id={fieldId}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            className="mt-0.5 h-5 w-5 shrink-0 rounded text-brand-primary focus:ring-brand-primary"
            {...rest}
          />
          <span className="text-sm text-slate-700">{label}</span>
        </label>
        {error && (
          <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-600">
            {error}
          </p>
        )}
      </div>
    )
  },
)
