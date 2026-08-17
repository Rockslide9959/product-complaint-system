import type { ChangeEventHandler, Ref } from 'react'

interface RadioOption {
  value: string
  label: string
}

/**
 * Looser than react-hook-form's UseFormRegisterReturn so both a plain
 * register() call and a Controller-based adapter (used when the stored
 * value needs a non-string transform, e.g. yes/no radios backed by a
 * boolean field) can be passed through unchanged. onBlur is typed loosely
 * since register() and Controller's field.onBlur have different (but both
 * valid) signatures.
 */
interface RadioGroupRegistration {
  name: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onBlur: (...args: any[]) => any
  onChange: ChangeEventHandler<HTMLInputElement>
  ref: Ref<HTMLInputElement>
}

interface RadioGroupFieldProps {
  legend: string
  options: RadioOption[]
  registration: RadioGroupRegistration
  error?: string
  required?: boolean
  className?: string
  hint?: string
}

export function RadioGroupField({
  legend,
  options,
  registration,
  error,
  required,
  className,
  hint,
}: RadioGroupFieldProps) {
  return (
    <fieldset className={className}>
      <legend className="text-sm font-medium text-slate-900">
        {legend}
        {required && <span className="text-red-600"> *</span>}
      </legend>
      {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-slate-300 px-4 py-2 text-base text-slate-900 has-[:checked]:border-brand-primary has-[:checked]:bg-blue-50 has-[:checked]:text-brand-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-primary"
          >
            <input
              type="radio"
              value={option.value}
              aria-invalid={error ? true : undefined}
              className="h-4 w-4 shrink-0 text-brand-primary focus:ring-brand-primary"
              {...registration}
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  )
}
