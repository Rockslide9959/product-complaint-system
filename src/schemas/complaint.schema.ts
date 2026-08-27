import { z } from 'zod'
import { Timestamp } from 'firebase/firestore'
import { complaintStatusSchema, prioritySchema } from './enums'
import { customerDetailsSchema } from './customer.schema'
import { productDetailsSchema } from './product.schema'
import {
  complaintDetailsSchema,
  complaintDetailsFormSchema,
} from './complaintDetails.schema'
import { optionalTrimmed } from './shared'
import { internalAssessmentSchema } from './internalAssessment.schema'
import { factoryResponseSchema } from './factoryResponse.schema'
import { resolutionSchema } from './resolution.schema'
import { complaintAttachmentSchema } from './attachment.schema'
import { MAX_ATTACHMENT_COUNT } from '@/lib/attachments/constants'

/** Full complaint document as stored in and read back from Firestore. */
export const complaintSchema = z.object({
  id: z.string(),
  referenceNumber: z.string(),
  customerUid: z.string(),
  customer: customerDetailsSchema,
  product: productDetailsSchema,
  complaint: complaintDetailsSchema,
  status: complaintStatusSchema,
  priority: prioritySchema,
  internalAssessment: internalAssessmentSchema,
  factoryResponse: factoryResponseSchema,
  resolution: resolutionSchema,
  attachments: z.array(complaintAttachmentSchema).max(MAX_ATTACHMENT_COUNT).default([]),
  // Staff-set "this complaint is done" flag. Independent of `status` — it's
  // a simple archive toggle that moves the complaint into the dashboard's
  // "Completed" section without disappearing. Absent on complaints created
  // before this feature and on freshly-submitted ones.
  completed: z.boolean().default(false),
  completedAt: z.instanceof(Timestamp).optional(),
  completedByName: optionalTrimmed(150),
  createdAt: z.instanceof(Timestamp),
  updatedAt: z.instanceof(Timestamp),
  submittedAt: z.instanceof(Timestamp),
})

export type Complaint = z.infer<typeof complaintSchema>

/**
 * What the customer-facing multi-step form collects and validates.
 * Deliberately excludes every staff/internal field — those are added
 * server-side (i.e. by the trusted client logic at submit time, never
 * user-editable) and are also rejected by Firestore Security Rules if a
 * customer request tries to include them.
 */
export const complaintSubmissionSchema = z.object({
  customer: customerDetailsSchema,
  product: productDetailsSchema,
  complaint: complaintDetailsFormSchema,
  consentConfirmed: z.boolean().refine((value) => value === true, {
    message: 'You must confirm the information provided is accurate',
  }),
})

export type ComplaintSubmission = z.infer<typeof complaintSubmissionSchema>
