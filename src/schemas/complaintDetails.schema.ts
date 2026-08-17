import { z } from 'zod'
import { complaintCategorySchema } from './enums'
import { evidenceLinkSchema, optionalTrimmed, requiredDateString } from './shared'

/** Canonical shape as stored in / read back from Firestore. */
export const complaintDetailsSchema = z
  .object({
    summary: z
      .string()
      .trim()
      .min(20, 'Please describe the issue in at least 20 characters')
      .max(4000),
    category: complaintCategorySchema,
    dateIssueDiscovered: requiredDateString('Date discovered'),
    quantityAffected: z.number().int().min(1).max(1_000_000).optional(),
    productStillUsable: z.boolean(),
    injuryOccurred: z.boolean(),
    injuryExplanation: optionalTrimmed(2000),
    evidenceLinks: z.array(evidenceLinkSchema).max(10),
  })
  .refine((data) => !data.injuryOccurred || Boolean(data.injuryExplanation), {
    message: 'Please describe the injury',
    path: ['injuryExplanation'],
  })

export type ComplaintDetails = z.infer<typeof complaintDetailsSchema>

/**
 * Shape the customer-facing form actually works with. Every field matches
 * its natural HTML input value type — quantityAffected is a string here,
 * not a number — so react-hook-form's typing stays simple with no
 * input/output split. Mapped to ComplaintDetails (see
 * lib/firestore/complaints.ts) before being written to Firestore.
 */
export const complaintDetailsFormSchema = z
  .object({
    summary: z
      .string()
      .trim()
      .min(20, 'Please describe the issue in at least 20 characters')
      .max(4000),
    category: complaintCategorySchema,
    dateIssueDiscovered: requiredDateString('Date discovered'),
    quantityAffected: z
      .string()
      .trim()
      .refine(
        (value) =>
          value === '' ||
          (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 1_000_000),
        { message: 'Enter a whole number of at least 1' },
      ),
    productStillUsable: z.boolean(),
    injuryOccurred: z.boolean(),
    injuryExplanation: optionalTrimmed(2000),
    evidenceLinks: z.array(evidenceLinkSchema).max(10),
  })
  .refine((data) => !data.injuryOccurred || Boolean(data.injuryExplanation), {
    message: 'Please describe the injury',
    path: ['injuryExplanation'],
  })

export type ComplaintDetailsForm = z.infer<typeof complaintDetailsFormSchema>
