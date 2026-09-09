import { z } from 'zod'
import { preferredContactMethodSchema, regionSchema } from './enums'
import { optionalTrimmed } from './shared'

export const customerDetailsSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200),
  phone: z.string().trim().min(6, 'Enter a valid phone number').max(30),
  preferredContactMethod: preferredContactMethodSchema,
  companyName: optionalTrimmed(150),
  location: optionalTrimmed(150),
  // Province the complaint relates to. Optional, and '' is allowed so the
  // form's unselected dropdown validates — a blank value is stripped before
  // the Firestore write (see lib/firestore/removeUndefined.ts), exactly like
  // the other optional customer fields.
  region: z.union([regionSchema, z.literal('')]).optional(),
})

export type CustomerDetails = z.infer<typeof customerDetailsSchema>
