import { z } from 'zod'
import { Timestamp } from 'firebase/firestore'
import { historyEventTypeSchema } from './enums'
import { optionalTrimmed } from './shared'

export const historyEventSchema = z.object({
  id: z.string(),
  type: historyEventTypeSchema,
  description: z.string().trim().min(1).max(1000),
  timestamp: z.instanceof(Timestamp),
  staffUid: optionalTrimmed(128),
  staffDisplayName: optionalTrimmed(150),
})

export type HistoryEvent = z.infer<typeof historyEventSchema>

export const newHistoryEventSchema = historyEventSchema.omit({
  id: true,
  timestamp: true,
})

export type NewHistoryEvent = z.infer<typeof newHistoryEventSchema>
