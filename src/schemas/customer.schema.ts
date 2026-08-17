import { z } from 'zod'
import { preferredContactMethodSchema } from './enums'
import { optionalTrimmed } from './shared'

export const customerDetailsSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200),
  phone: z.string().trim().min(6, 'Enter a valid phone number').max(30),
  preferredContactMethod: preferredContactMethodSchema,
  companyName: optionalTrimmed(150),
  location: optionalTrimmed(150),
})

export type CustomerDetails = z.infer<typeof customerDetailsSchema>
