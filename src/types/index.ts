/**
 * Central export point for all persisted-data types. Types are inferred
 * from the Zod schemas in src/schemas/ (the single source of truth) so the
 * runtime validation and the compile-time types can never drift apart.
 */
export type {
  ComplaintStatus,
  Priority,
  ComplaintCategory,
  PreferredContactMethod,
  ResolutionType,
  ComplaintConfirmed,
  StaffRole,
  HistoryEventType,
} from '@/schemas/enums'
export {
  complaintStatusLabels,
  priorityLabels,
  complaintCategoryLabels,
  resolutionTypeLabels,
} from '@/schemas/enums'

export type { CustomerDetails } from '@/schemas/customer.schema'
export type { ProductDetails } from '@/schemas/product.schema'
export type { ComplaintDetails } from '@/schemas/complaintDetails.schema'
export type { InternalAssessment } from '@/schemas/internalAssessment.schema'
export type { FactoryResponse } from '@/schemas/factoryResponse.schema'
export type { FinalResolution } from '@/schemas/resolution.schema'
export type { StaffUser, NewStaffUser } from '@/schemas/staffUser.schema'
export type { HistoryEvent, NewHistoryEvent } from '@/schemas/history.schema'
export type { Complaint, ComplaintSubmission } from '@/schemas/complaint.schema'
