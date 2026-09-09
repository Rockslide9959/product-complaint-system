import { z } from 'zod'

export const complaintStatusValues = [
  'new',
  'under_review',
  'awaiting_customer_info',
  'awaiting_factory_response',
  'in_progress',
  'resolved',
  'closed',
  'rejected',
] as const
export const complaintStatusSchema = z.enum(complaintStatusValues)
export type ComplaintStatus = z.infer<typeof complaintStatusSchema>

export const complaintStatusLabels: Record<ComplaintStatus, string> = {
  new: 'New',
  under_review: 'Under Review',
  awaiting_customer_info: 'Awaiting Customer Information',
  awaiting_factory_response: 'Awaiting Factory Response',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
  rejected: 'Rejected',
}

export const priorityValues = ['low', 'normal', 'high', 'urgent'] as const
export const prioritySchema = z.enum(priorityValues)
export type Priority = z.infer<typeof prioritySchema>

export const priorityLabels: Record<Priority, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
}

export const complaintCategoryValues = [
  'product_defect',
  'damage',
  'incorrect_item',
  'missing_parts',
  'performance_problem',
  'labelling_problem',
  'packaging_problem',
  'safety_concern',
  'other',
] as const
export const complaintCategorySchema = z.enum(complaintCategoryValues)
export type ComplaintCategory = z.infer<typeof complaintCategorySchema>

export const complaintCategoryLabels: Record<ComplaintCategory, string> = {
  product_defect: 'Product defect',
  damage: 'Damage',
  incorrect_item: 'Incorrect item',
  missing_parts: 'Missing parts',
  performance_problem: 'Performance problem',
  labelling_problem: 'Labelling problem',
  packaging_problem: 'Packaging problem',
  safety_concern: 'Safety concern',
  other: 'Other',
}

// South African provinces the customer can pick from when submitting a
// complaint. Stored as these stable snake_case codes; `regionLabels` holds
// the display text. Order here is the order shown in the dropdown.
export const regionValues = [
  'western_cape',
  'eastern_cape',
  'gauteng',
  'free_state',
  'limpopo',
  'kwazulu_natal',
] as const
export const regionSchema = z.enum(regionValues)
export type Region = z.infer<typeof regionSchema>

export const regionLabels: Record<Region, string> = {
  western_cape: 'Western Cape',
  eastern_cape: 'Eastern Cape',
  gauteng: 'Gauteng',
  free_state: 'Free State',
  limpopo: 'Limpopo',
  kwazulu_natal: 'KwaZulu-Natal',
}

export const preferredContactMethodValues = ['email', 'phone'] as const
export const preferredContactMethodSchema = z.enum(preferredContactMethodValues)
export type PreferredContactMethod = z.infer<typeof preferredContactMethodSchema>

export const resolutionTypeValues = [
  'refund',
  'credit',
  'replacement',
  'repair',
  'technical_assistance',
  'apology',
  'no_fault_found',
  'other',
] as const
export const resolutionTypeSchema = z.enum(resolutionTypeValues)
export type ResolutionType = z.infer<typeof resolutionTypeSchema>

export const resolutionTypeLabels: Record<ResolutionType, string> = {
  refund: 'Refund',
  credit: 'Credit',
  replacement: 'Replacement',
  repair: 'Repair',
  technical_assistance: 'Technical assistance',
  apology: 'Apology',
  no_fault_found: 'No fault found',
  other: 'Other',
}

export const complaintConfirmedValues = ['yes', 'no', 'inconclusive'] as const
export const complaintConfirmedSchema = z.enum(complaintConfirmedValues)
export type ComplaintConfirmed = z.infer<typeof complaintConfirmedSchema>

export const staffRoleValues = ['admin', 'staff'] as const
export const staffRoleSchema = z.enum(staffRoleValues)
export type StaffRole = z.infer<typeof staffRoleSchema>

export const historyEventTypeValues = [
  'complaint_submitted',
  'status_changed',
  'priority_changed',
  'assignment_changed',
  'factory_response_updated',
  'resolution_added',
  'complaint_closed',
  'complaint_completed',
  'complaint_reopened',
] as const
export const historyEventTypeSchema = z.enum(historyEventTypeValues)
export type HistoryEventType = z.infer<typeof historyEventTypeSchema>
