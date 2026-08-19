/**
 * Client-only staging state for a file the customer has selected but not
 * yet (or not successfully) uploaded. Deliberately kept out of the
 * react-hook-form form values — a File can't survive the JSON round-trip
 * useDraftAutosave does to localStorage (see draftStorage.ts), so
 * attachments are tracked as separate state in ComplaintFormPage instead
 * and simply don't survive a page reload the way the rest of the draft
 * does. previewUrl (when set) is an object URL created with
 * URL.createObjectURL and MUST be revoked with URL.revokeObjectURL when
 * the draft is removed or replaced, or it leaks memory for the life of the
 * tab.
 */
export interface AttachmentDraft {
  id: string
  file: File
  status: 'pending' | 'uploading' | 'error'
  progress: number
  previewUrl: string | null
}
