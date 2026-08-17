import type { Timestamp } from 'firebase/firestore'

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function formatTimestamp(timestamp: Timestamp): string {
  return dateFormatter.format(timestamp.toDate())
}

export function formatDate(date: Date): string {
  return dateFormatter.format(date)
}
