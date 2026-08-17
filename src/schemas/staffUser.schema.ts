import { z } from 'zod'
import { Timestamp } from 'firebase/firestore'
import { staffRoleSchema } from './enums'

export const staffUserSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  displayName: z.string().trim().min(1).max(150),
  role: staffRoleSchema,
  active: z.boolean(),
  createdAt: z.instanceof(Timestamp),
})

export type StaffUser = z.infer<typeof staffUserSchema> & { uid: string }

export const newStaffUserSchema = staffUserSchema.omit({ createdAt: true })

export type NewStaffUser = z.infer<typeof newStaffUserSchema>
