import { useFormContext } from 'react-hook-form'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'
import { TextField } from '@/components/ui/TextField'

export function StepProduct() {
  const {
    register,
    formState: { errors },
  } = useFormContext<ComplaintSubmission>()

  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Product details</h2>
        <p className="mt-1 text-sm text-slate-600">
          Tell us which product this complaint concerns.
        </p>
      </div>

      <TextField
        label="Product name"
        required
        error={errors.product?.productName?.message}
        {...register('product.productName')}
      />
      <TextField
        label="SKU or model number"
        required
        error={errors.product?.skuOrModelNumber?.message}
        {...register('product.skuOrModelNumber')}
      />
      <TextField
        label="Batch, lot or serial number"
        hint="Optional"
        error={errors.product?.batchLotSerialNumber?.message}
        {...register('product.batchLotSerialNumber')}
      />
      <TextField
        label="Date of purchase"
        type="date"
        required
        max={today}
        error={errors.product?.dateOfPurchase?.message}
        {...register('product.dateOfPurchase')}
      />
      <TextField
        label="Invoice number"
        hint="Optional"
        error={errors.product?.invoiceNumber?.message}
        {...register('product.invoiceNumber')}
      />
      <TextField
        label="Store or location purchased from"
        hint="Optional"
        error={errors.product?.storeOrLocation?.message}
        {...register('product.storeOrLocation')}
      />
    </div>
  )
}
