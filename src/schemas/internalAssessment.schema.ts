import { z } from 'zod'
import { optionalTrimmed } from './shared'

export const internalAssessmentSchema = z.object({
  assignedStaffUid: optionalTrimmed(128),
  assignedStaffName: optionalTrimmed(150),
  assignedDepartment: optionalTrimmed(150),
  initialAssessment: optionalTrimmed(2000),
  immediateActionTaken: optionalTrimmed(2000),
  supportProvided: optionalTrimmed(2000),
  internalNotes: optionalTrimmed(4000),
})

export type InternalAssessment = z.infer<typeof internalAssessmentSchema>

export const emptyInternalAssessment: InternalAssessment = {}
