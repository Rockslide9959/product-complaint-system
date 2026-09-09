import { useFormContext } from 'react-hook-form'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'
import { regionLabels, regionValues } from '@/schemas/enums'
import { TextField } from '@/components/ui/TextField'
import { SelectField } from '@/components/ui/SelectField'
import { RadioGroupField } from '@/components/ui/RadioGroupField'

const regionOptions = regionValues.map((value) => ({
  value,
  label: regionLabels[value],
}))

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
      <SelectField
        label="Province / region"
        hint="Optional"
        placeholder="Select a province"
        options={regionOptions}
        error={errors.customer?.region?.message}
        {...register('customer.region')}
      />
      <TextField
        label="Town / city"
        hint="Optional"
        error={errors.customer?.location?.message}
        {...register('customer.location')}
      />
    </div>
  )
}
