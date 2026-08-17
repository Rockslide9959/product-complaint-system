import { z } from 'zod'
import { optionalTrimmed, requiredDateString } from './shared'

export const productDetailsSchema = z.object({
  productName: z.string().trim().min(1, 'Product name is required').max(150),
  skuOrModelNumber: z.string().trim().min(1, 'SKU or model number is required').max(100),
  batchLotSerialNumber: optionalTrimmed(100),
  dateOfPurchase: requiredDateString('Date of purchase'),
  invoiceNumber: optionalTrimmed(100),
  storeOrLocation: optionalTrimmed(150),
})

export type ProductDetails = z.infer<typeof productDetailsSchema>
