import type { Complaint } from '@/schemas/complaint.schema'
import type { ComplaintCategory, ComplaintStatus, Priority } from '@/schemas/enums'

// Every status falls into exactly one bucket below, so the stat tiles
// always partition the full complaint set with no overlap and no gaps.
// Adjust freely if the business wants a different grouping later.
export const OPEN_STATUSES: ComplaintStatus[] = [
  'new',
  'under_review',
  'awaiting_customer_info',
]
export const IN_PROGRESS_STATUSES: ComplaintStatus[] = ['in_progress']
export const AWAITING_FACTORY_STATUSES: ComplaintStatus[] = ['awaiting_factory_response']
export const CLOSED_STATUSES: ComplaintStatus[] = ['resolved', 'closed', 'rejected']

export interface DashboardStats {
  total: number
  open: number
  inProgress: number
  awaitingFactoryResponse: number
  closed: number
  urgent: number
}

export function computeStats(complaints: Complaint[]): DashboardStats {
  // The stat tiles count only complaints that are still active work. Once
  // staff mark a complaint complete it drops out of every tile — including
  // the headline total — so the numbers up top always reflect what's left
  // to deal with, and they tick down the moment a complaint is completed.
  const activeComplaints = complaints.filter((complaint) => !complaint.completed)

  const stats: DashboardStats = {
    total: activeComplaints.length,
    open: 0,
    inProgress: 0,
    awaitingFactoryResponse: 0,
    closed: 0,
    urgent: 0,
  }

  for (const complaint of activeComplaints) {
    if (OPEN_STATUSES.includes(complaint.status)) stats.open += 1
    else if (IN_PROGRESS_STATUSES.includes(complaint.status)) stats.inProgress += 1
    else if (AWAITING_FACTORY_STATUSES.includes(complaint.status))
      stats.awaitingFactoryResponse += 1
    else if (CLOSED_STATUSES.includes(complaint.status)) stats.closed += 1

    if (complaint.priority === 'urgent' && !CLOSED_STATUSES.includes(complaint.status)) {
      stats.urgent += 1
    }
  }

  return stats
}

export interface DashboardFilters {
  search: string
  status: ComplaintStatus | 'all'
  category: ComplaintCategory | 'all'
  dateFrom: string
  dateTo: string
  urgentOnly: boolean
}

export const defaultFilters: DashboardFilters = {
  search: '',
  status: 'all',
  category: 'all',
  dateFrom: '',
  dateTo: '',
  urgentOnly: false,
}

export function hasActiveFilters(filters: DashboardFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.status !== 'all' ||
    filters.category !== 'all' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    filters.urgentOnly
  )
}

export function filterComplaints(
  complaints: Complaint[],
  filters: DashboardFilters,
): Complaint[] {
  const search = filters.search.trim().toLowerCase()

  return complaints.filter((complaint) => {
    if (filters.status !== 'all' && complaint.status !== filters.status) return false
    if (filters.category !== 'all' && complaint.complaint.category !== filters.category)
      return false
    if (filters.urgentOnly && complaint.priority !== 'urgent') return false

    if (filters.dateFrom) {
      const from = new Date(filters.dateFrom)
      if (complaint.createdAt.toDate() < from) return false
    }
    if (filters.dateTo) {
      const to = new Date(filters.dateTo)
      to.setHours(23, 59, 59, 999)
      if (complaint.createdAt.toDate() > to) return false
    }

    if (search) {
      const haystack = [
        complaint.referenceNumber,
        complaint.customer.name,
        complaint.customer.email,
        complaint.product.productName,
        complaint.product.skuOrModelNumber,
        complaint.product.batchLotSerialNumber ?? '',
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(search)) return false
    }

    return true
  })
}

/**
 * Splits complaints into the ones staff have marked complete and everything
 * else. The dashboard shows these as two separate sections — a completed
 * complaint doesn't disappear, it just moves out of the main working list.
 */
export function partitionByCompletion(complaints: Complaint[]): {
  active: Complaint[]
  completed: Complaint[]
} {
  const active: Complaint[] = []
  const completed: Complaint[] = []
  for (const complaint of complaints) {
    if (complaint.completed) completed.push(complaint)
    else active.push(complaint)
  }
  return { active, completed }
}

export type SortOption = 'newest' | 'oldest' | 'priority'

const PRIORITY_RANK: Record<Priority, number> = { urgent: 4, high: 3, normal: 2, low: 1 }

export function sortComplaints(complaints: Complaint[], sort: SortOption): Complaint[] {
  const sorted = [...complaints]

  switch (sort) {
    case 'newest':
      return sorted.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())
    case 'oldest':
      return sorted.sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis())
    case 'priority':
      return sorted.sort((a, b) => {
        const rankDiff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]
        return rankDiff !== 0 ? rankDiff : b.createdAt.toMillis() - a.createdAt.toMillis()
      })
    default:
      return sorted
  }
}
