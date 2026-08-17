import { z } from 'zod'
import { complaintConfirmedSchema } from './enums'
import { optionalDateString, optionalTrimmed } from './shared'

/**
 * Kept isolated from the rest of the complaint schema because the exact
 * meaning and required fields of "factory response" have not been fully
 * confirmed with the business yet. Every field is optional in v1 so staff
 * can fill this in gradually as information arrives from the factory.
 * Adding/renaming a field here only requires updating this file, the
 * matching section of the Firestore rules, the detail-page form, and the
 * PDF export section — nothing else in the app depends on its shape.
 */
export const factoryResponseSchema = z.object({
  factoryName: optionalTrimmed(150),
  factoryContactPerson: optionalTrimmed(150),
  factoryResponseDate: optionalDateString,
  investigationSummary: optionalTrimmed(4000),
  rootCause: optionalTrimmed(2000),
  complaintConfirmed: complaintConfirmedSchema.optional(),
  correctiveAction: optionalTrimmed(2000),
  preventiveAction: optionalTrimmed(2000),
  capaReferenceNumber: optionalTrimmed(100),
  recommendedResolution: optionalTrimmed(2000),
  additionalComments: optionalTrimmed(2000),
})

export type FactoryResponse = z.infer<typeof factoryResponseSchema>

export const emptyFactoryResponse: FactoryResponse = {}
