import { describe, expect, it } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import type { Complaint } from '@/schemas/complaint.schema'
import type { ComplaintCategory, ComplaintStatus, Priority } from '@/schemas/enums'
import {
  computeStats,
  defaultFilters,
  filterComplaints,
  hasActiveFilters,
  partitionByCompletion,
  sortComplaints,
} from './dashboardLogic'

let counter = 0

function makeComplaint(overrides: {
  status?: ComplaintStatus
  priority?: Priority
  category?: ComplaintCategory
  referenceNumber?: string
  customerName?: string
  productName?: string
  sku?: string
  createdAt?: Date
  completed?: boolean
}): Complaint {
  counter += 1
  const createdAt = Timestamp.fromDate(
    overrides.createdAt ?? new Date('2026-01-01T00:00:00Z'),
  )
  return {
    id: `id-${counter}`,
    referenceNumber: overrides.referenceNumber ?? `PCR-2026-TEST${counter}`,
    customerUid: `uid-${counter}`,
    customer: {
      name: overrides.customerName ?? 'Jane Customer',
      email: 'jane@example.com',
      phone: '555-0100',
      preferredContactMethod: 'email',
    },
    product: {
      productName: overrides.productName ?? 'Widget',
      skuOrModelNumber: overrides.sku ?? 'SKU-1',
      dateOfPurchase: '2026-01-01',
    },
    complaint: {
      summary: 'A sufficiently long complaint summary describing the issue.',
      category: overrides.category ?? 'product_defect',
      dateIssueDiscovered: '2026-01-01',
      productStillUsable: true,
      injuryOccurred: false,
      evidenceLinks: [],
    },
    status: overrides.status ?? 'new',
    priority: overrides.priority ?? 'normal',
    completed: overrides.completed ?? false,
    internalAssessment: {},
    factoryResponse: {},
    resolution: {},
    attachments: [],
    createdAt,
    updatedAt: createdAt,
    submittedAt: createdAt,
  }
}

describe('computeStats', () => {
  it('partitions complaints into non-overlapping status buckets', () => {
    const complaints = [
      makeComplaint({ status: 'new' }),
      makeComplaint({ status: 'under_review' }),
      makeComplaint({ status: 'in_progress' }),
      makeComplaint({ status: 'awaiting_factory_response' }),
      makeComplaint({ status: 'resolved' }),
      makeComplaint({ status: 'closed' }),
      makeComplaint({ status: 'rejected' }),
    ]
    const stats = computeStats(complaints)
    expect(stats.total).toBe(7)
    expect(stats.open).toBe(2)
    expect(stats.inProgress).toBe(1)
    expect(stats.awaitingFactoryResponse).toBe(1)
    expect(stats.closed).toBe(3)
  })

  it('counts urgent complaints that are not yet closed', () => {
    const complaints = [
      makeComplaint({ priority: 'urgent', status: 'new' }),
      makeComplaint({ priority: 'urgent', status: 'in_progress' }),
      makeComplaint({ priority: 'urgent', status: 'closed' }),
      makeComplaint({ priority: 'normal', status: 'new' }),
    ]
    expect(computeStats(complaints).urgent).toBe(2)
  })

  it('excludes completed complaints from every tile', () => {
    const complaints = [
      makeComplaint({ status: 'new' }),
      makeComplaint({ status: 'in_progress', completed: true }),
      makeComplaint({ status: 'awaiting_factory_response' }),
      makeComplaint({ priority: 'urgent', status: 'new', completed: true }),
    ]
    const stats = computeStats(complaints)
    expect(stats.total).toBe(2)
    expect(stats.open).toBe(1)
    expect(stats.inProgress).toBe(0)
    expect(stats.awaitingFactoryResponse).toBe(1)
    expect(stats.urgent).toBe(0)
  })

  it('returns all zeroes for an empty list', () => {
    expect(computeStats([])).toEqual({
      total: 0,
      open: 0,
      inProgress: 0,
      awaitingFactoryResponse: 0,
      closed: 0,
      urgent: 0,
    })
  })
})

describe('filterComplaints', () => {
  const complaints = [
    makeComplaint({
      referenceNumber: 'PCR-2026-AAA',
      customerName: 'Alice',
      productName: 'Blender',
      sku: 'BLD-1',
    }),
    makeComplaint({
      referenceNumber: 'PCR-2026-BBB',
      customerName: 'Bob',
      productName: 'Toaster',
      sku: 'TST-1',
    }),
  ]

  it('matches search against reference number, customer, product and sku', () => {
    expect(
      filterComplaints(complaints, { ...defaultFilters, search: 'alice' }),
    ).toHaveLength(1)
    expect(
      filterComplaints(complaints, { ...defaultFilters, search: 'toaster' }),
    ).toHaveLength(1)
    expect(
      filterComplaints(complaints, { ...defaultFilters, search: 'TST-1' }),
    ).toHaveLength(1)
    expect(
      filterComplaints(complaints, { ...defaultFilters, search: 'nonexistent' }),
    ).toHaveLength(0)
  })

  it('filters by status', () => {
    const mixed = [makeComplaint({ status: 'new' }), makeComplaint({ status: 'closed' })]
    expect(filterComplaints(mixed, { ...defaultFilters, status: 'closed' })).toHaveLength(
      1,
    )
  })

  it('filters by category', () => {
    const mixed = [
      makeComplaint({ category: 'damage' }),
      makeComplaint({ category: 'safety_concern' }),
    ]
    expect(
      filterComplaints(mixed, { ...defaultFilters, category: 'safety_concern' }),
    ).toHaveLength(1)
  })

  it('filters by urgentOnly', () => {
    const mixed = [
      makeComplaint({ priority: 'urgent' }),
      makeComplaint({ priority: 'low' }),
    ]
    expect(filterComplaints(mixed, { ...defaultFilters, urgentOnly: true })).toHaveLength(
      1,
    )
  })

  it('filters by date range', () => {
    const mixed = [
      makeComplaint({ createdAt: new Date('2026-01-01') }),
      makeComplaint({ createdAt: new Date('2026-02-01') }),
      makeComplaint({ createdAt: new Date('2026-03-01') }),
    ]
    const result = filterComplaints(mixed, {
      ...defaultFilters,
      dateFrom: '2026-01-15',
      dateTo: '2026-02-15',
    })
    expect(result).toHaveLength(1)
  })
})

describe('sortComplaints', () => {
  it('sorts newest first', () => {
    const complaints = [
      makeComplaint({ referenceNumber: 'OLD', createdAt: new Date('2026-01-01') }),
      makeComplaint({ referenceNumber: 'NEW', createdAt: new Date('2026-02-01') }),
    ]
    const sorted = sortComplaints(complaints, 'newest')
    expect(sorted[0]?.referenceNumber).toBe('NEW')
  })

  it('sorts oldest first', () => {
    const complaints = [
      makeComplaint({ referenceNumber: 'OLD', createdAt: new Date('2026-01-01') }),
      makeComplaint({ referenceNumber: 'NEW', createdAt: new Date('2026-02-01') }),
    ]
    const sorted = sortComplaints(complaints, 'oldest')
    expect(sorted[0]?.referenceNumber).toBe('OLD')
  })

  it('sorts by priority, highest first', () => {
    const complaints = [
      makeComplaint({ referenceNumber: 'LOW', priority: 'low' }),
      makeComplaint({ referenceNumber: 'URGENT', priority: 'urgent' }),
      makeComplaint({ referenceNumber: 'NORMAL', priority: 'normal' }),
      makeComplaint({ referenceNumber: 'HIGH', priority: 'high' }),
    ]
    const sorted = sortComplaints(complaints, 'priority')
    expect(sorted.map((c) => c.referenceNumber)).toEqual([
      'URGENT',
      'HIGH',
      'NORMAL',
      'LOW',
    ])
  })

  it('does not mutate the input array', () => {
    const complaints = [
      makeComplaint({ referenceNumber: 'A', createdAt: new Date('2026-01-01') }),
      makeComplaint({ referenceNumber: 'B', createdAt: new Date('2026-02-01') }),
    ]
    const original = [...complaints]
    sortComplaints(complaints, 'newest')
    expect(complaints).toEqual(original)
  })
})

describe('partitionByCompletion', () => {
  it('separates completed complaints from active ones', () => {
    const complaints = [
      makeComplaint({ referenceNumber: 'ACTIVE-1' }),
      makeComplaint({ referenceNumber: 'DONE-1', completed: true }),
      makeComplaint({ referenceNumber: 'ACTIVE-2' }),
      makeComplaint({ referenceNumber: 'DONE-2', completed: true }),
    ]
    const { active, completed } = partitionByCompletion(complaints)
    expect(active.map((c) => c.referenceNumber)).toEqual(['ACTIVE-1', 'ACTIVE-2'])
    expect(completed.map((c) => c.referenceNumber)).toEqual(['DONE-1', 'DONE-2'])
  })

  it('preserves the incoming order within each bucket', () => {
    const complaints = [
      makeComplaint({ referenceNumber: 'B', completed: true }),
      makeComplaint({ referenceNumber: 'A', completed: true }),
    ]
    expect(
      partitionByCompletion(complaints).completed.map((c) => c.referenceNumber),
    ).toEqual(['B', 'A'])
  })

  it('returns everything as active when nothing is completed', () => {
    const complaints = [makeComplaint({}), makeComplaint({})]
    const { active, completed } = partitionByCompletion(complaints)
    expect(active).toHaveLength(2)
    expect(completed).toHaveLength(0)
  })
})

describe('hasActiveFilters', () => {
  it('is false for the default filters', () => {
    expect(hasActiveFilters(defaultFilters)).toBe(false)
  })

  it('is true when any filter is set', () => {
    expect(hasActiveFilters({ ...defaultFilters, search: 'x' })).toBe(true)
    expect(hasActiveFilters({ ...defaultFilters, status: 'new' })).toBe(true)
    expect(hasActiveFilters({ ...defaultFilters, urgentOnly: true })).toBe(true)
  })
})
