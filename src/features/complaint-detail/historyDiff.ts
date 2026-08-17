import {
  complaintStatusLabels,
  priorityLabels,
  type ComplaintStatus,
  type Priority,
} from '@/schemas/enums'
import type { InternalAssessment } from '@/schemas/internalAssessment.schema'
import type { FactoryResponse } from '@/schemas/factoryResponse.schema'
import type { FinalResolution } from '@/schemas/resolution.schema'
import type { NewHistoryEvent } from '@/schemas/history.schema'

export interface StaffIdentity {
  uid: string
  displayName: string
}

function withStaff(
  event: Omit<NewHistoryEvent, 'staffUid' | 'staffDisplayName'>,
  staff: StaffIdentity,
): NewHistoryEvent {
  return { ...event, staffUid: staff.uid, staffDisplayName: staff.displayName }
}

/**
 * Compares the internal-management fields before/after a save and returns
 * the audit-history events that change implies. A status change to
 * "closed" is logged as complaint_closed instead of a generic
 * status_changed entry — it's the more specific, more useful event type.
 */
export function diffInternalManagement(
  before: {
    status: ComplaintStatus
    priority: Priority
    internalAssessment: InternalAssessment
  },
  after: {
    status: ComplaintStatus
    priority: Priority
    internalAssessment: InternalAssessment
  },
  staff: StaffIdentity,
): NewHistoryEvent[] {
  const events: NewHistoryEvent[] = []

  if (before.status !== after.status) {
    if (after.status === 'closed') {
      events.push(
        withStaff(
          {
            type: 'complaint_closed',
            description: `Complaint closed (previously ${complaintStatusLabels[before.status]})`,
          },
          staff,
        ),
      )
    } else {
      events.push(
        withStaff(
          {
            type: 'status_changed',
            description: `Status changed from ${complaintStatusLabels[before.status]} to ${complaintStatusLabels[after.status]}`,
          },
          staff,
        ),
      )
    }
  }

  if (before.priority !== after.priority) {
    events.push(
      withStaff(
        {
          type: 'priority_changed',
          description: `Priority changed from ${priorityLabels[before.priority]} to ${priorityLabels[after.priority]}`,
        },
        staff,
      ),
    )
  }

  const assignmentChanged =
    (before.internalAssessment.assignedStaffName ?? '') !==
      (after.internalAssessment.assignedStaffName ?? '') ||
    (before.internalAssessment.assignedDepartment ?? '') !==
      (after.internalAssessment.assignedDepartment ?? '')

  if (assignmentChanged) {
    const target = [
      after.internalAssessment.assignedStaffName,
      after.internalAssessment.assignedDepartment,
    ]
      .filter(Boolean)
      .join(' / ')
    events.push(
      withStaff(
        {
          type: 'assignment_changed',
          description: target ? `Assigned to ${target}` : 'Assignment cleared',
        },
        staff,
      ),
    )
  }

  return events
}

export function diffFactoryResponse(
  before: FactoryResponse,
  after: FactoryResponse,
  staff: StaffIdentity,
): NewHistoryEvent[] {
  if (JSON.stringify(before) === JSON.stringify(after)) return []

  const isFirstTime = Object.keys(before).length === 0
  return [
    withStaff(
      {
        type: 'factory_response_updated',
        description: isFirstTime ? 'Factory response added' : 'Factory response updated',
      },
      staff,
    ),
  ]
}

export function diffResolution(
  before: FinalResolution,
  after: FinalResolution,
  staff: StaffIdentity,
): NewHistoryEvent[] {
  if (JSON.stringify(before) === JSON.stringify(after)) return []

  return [withStaff({ type: 'resolution_added', description: 'Resolution added' }, staff)]
}
