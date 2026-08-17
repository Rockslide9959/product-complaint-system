import { describe, expect, it } from 'vitest'
import {
  diffFactoryResponse,
  diffInternalManagement,
  diffResolution,
} from './historyDiff'

const staff = { uid: 'staff-1', displayName: 'Pat Staffer' }

describe('diffInternalManagement', () => {
  const base = {
    status: 'new' as const,
    priority: 'normal' as const,
    internalAssessment: {},
  }

  it('returns no events when nothing changed', () => {
    expect(diffInternalManagement(base, base, staff)).toEqual([])
  })

  it('logs status_changed for a normal status transition', () => {
    const after = { ...base, status: 'in_progress' as const }
    const events = diffInternalManagement(base, after, staff)
    expect(events).toHaveLength(1)
    expect(events[0]?.type).toBe('status_changed')
    expect(events[0]?.description).toContain('New')
    expect(events[0]?.description).toContain('In Progress')
    expect(events[0]?.staffUid).toBe('staff-1')
  })

  it('logs complaint_closed instead of status_changed when moving to closed', () => {
    const after = { ...base, status: 'closed' as const }
    const events = diffInternalManagement(base, after, staff)
    expect(events).toHaveLength(1)
    expect(events[0]?.type).toBe('complaint_closed')
  })

  it('logs priority_changed independently of status', () => {
    const after = { ...base, priority: 'urgent' as const }
    const events = diffInternalManagement(base, after, staff)
    expect(events).toHaveLength(1)
    expect(events[0]?.type).toBe('priority_changed')
  })

  it('logs both status and priority changes when both change together', () => {
    const after = { ...base, status: 'resolved' as const, priority: 'low' as const }
    const events = diffInternalManagement(base, after, staff)
    const types = events.map((e) => e.type)
    expect(types).toEqual(expect.arrayContaining(['status_changed', 'priority_changed']))
    expect(events).toHaveLength(2)
  })

  it('logs assignment_changed when the assigned staff name changes', () => {
    const after = {
      ...base,
      internalAssessment: { assignedStaffName: 'Jordan' },
    }
    const events = diffInternalManagement(base, after, staff)
    expect(events).toHaveLength(1)
    expect(events[0]?.type).toBe('assignment_changed')
    expect(events[0]?.description).toContain('Jordan')
  })

  it('does not log assignment_changed for unrelated internalAssessment edits', () => {
    const after = {
      ...base,
      internalAssessment: { internalNotes: 'Just some notes, no assignment change.' },
    }
    expect(diffInternalManagement(base, after, staff)).toEqual([])
  })

  it('reports assignment cleared when name/department are removed', () => {
    const withAssignment = {
      ...base,
      internalAssessment: { assignedStaffName: 'Jordan', assignedDepartment: 'QA' },
    }
    const events = diffInternalManagement(withAssignment, base, staff)
    expect(events).toHaveLength(1)
    expect(events[0]?.description).toBe('Assignment cleared')
  })
})

describe('diffFactoryResponse', () => {
  it('returns no events when nothing changed', () => {
    expect(diffFactoryResponse({}, {}, staff)).toEqual([])
  })

  it('reports "added" the first time a factory response is saved', () => {
    const events = diffFactoryResponse({}, { factoryName: 'Acme Mfg' }, staff)
    expect(events).toHaveLength(1)
    expect(events[0]?.description).toBe('Factory response added')
  })

  it('reports "updated" on subsequent edits', () => {
    const events = diffFactoryResponse(
      { factoryName: 'Acme Mfg' },
      { factoryName: 'Acme Mfg', rootCause: 'Faulty seal' },
      staff,
    )
    expect(events).toHaveLength(1)
    expect(events[0]?.description).toBe('Factory response updated')
  })
})

describe('diffResolution', () => {
  it('returns no events when nothing changed', () => {
    expect(diffResolution({}, {}, staff)).toEqual([])
  })

  it('logs resolution_added when the resolution changes', () => {
    const events = diffResolution({}, { resolutionType: 'refund' }, staff)
    expect(events).toHaveLength(1)
    expect(events[0]?.type).toBe('resolution_added')
  })
})
