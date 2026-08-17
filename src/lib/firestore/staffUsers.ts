import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/config/firebase'
import { staffUserSchema, type StaffUser } from '@/schemas/staffUser.schema'

export async function fetchStaffUser(uid: string): Promise<StaffUser | null> {
  const snapshot = await getDoc(doc(db, 'staffUsers', uid))
  if (!snapshot.exists()) return null

  const parsed = staffUserSchema.safeParse(snapshot.data())
  if (!parsed.success) {
    console.warn(`staffUsers/${uid} has an unexpected shape`, parsed.error)
    return null
  }

  return { uid, ...parsed.data }
}
