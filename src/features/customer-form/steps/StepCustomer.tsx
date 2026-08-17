import { useFormContext } from 'react-hook-form'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'
import { TextField } from '@/components/ui/TextField'
import { RadioGroupField } from '@/components/ui/RadioGroupField'

export function StepCustomer() {
  const {
    register,
    formState: { errors },
  } = useFormContext<ComplaintSubmission>()

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Your details</h2>
        <p className="mt-1 text-sm text-slate-600">
          So we know who to contact about this complaint.
        </p>
      </div>

      <TextField
        label="Full name"
        required
        autoComplete="name"
        error={errors.customer?.name?.message}
        {...register('customer.name')}
      />
      <TextField
        label="Email address"
        type="email"
        required
        autoComplete="email"
        error={errors.customer?.email?.message}
        {...register('customer.email')}
      />
      <TextField
        label="Phone number"
        type="tel"
        required
        autoComplete="tel"
        error={errors.customer?.phone?.message}
        {...register('customer.phone')}
      />
      <RadioGroupField
        legend="Preferred contact method"
        required
        options={[
          { value: 'email', label: 'Email' },
          { value: 'phone', label: 'Phone' },
        ]}
        registration={register('customer.preferredContactMethod')}
        error={
          errors.customer?.preferredContactMethod
            ? 'Please choose how we should contact you'
            : undefined
        }
      />
      <TextField
        label="Company name"
        hint="Optional"
        autoComplete="organization"
        error={errors.customer?.companyName?.message}
        {...register('customer.companyName')}
      />
      <TextField
        label="Location / region"
        hint="Optional"
        error={errors.customer?.location?.message}
        {...register('customer.location')}
      />
    </div>
  )
}
