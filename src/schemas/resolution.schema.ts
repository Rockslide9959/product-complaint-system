import { z } from 'zod'
import { resolutionTypeSchema } from './enums'
import { optionalDateString, optionalTrimmed } from './shared'

export const resolutionSchema = z.object({
  resolutionSummary: optionalTrimmed(2000),
  resolutionType: resolutionTypeSchema.optional(),
  customerAcceptedResolution: z.boolean().optional(),
  resolutionDate: optionalDateString,
  resolvedBy: optionalTrimmed(150),
  closingComments: optionalTrimmed(2000),
})

export type FinalResolution = z.infer<typeof resolutionSchema>

export const emptyResolution: FinalResolution = {}
