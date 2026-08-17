import { useEffect, useRef } from 'react'
import type { DefaultValues, UseFormReturn } from 'react-hook-form'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'

const DRAFT_STORAGE_KEY = 'complaint-form-draft-v1'
const AUTOSAVE_DEBOUNCE_MS = 800

export function readDraft(): DefaultValues<ComplaintSubmission> | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as DefaultValues<ComplaintSubmission>
  } catch {
    return null
  }
}

export function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY)
  } catch {
    // localStorage may be unavailable — nothing to clean up in that case.
  }
}

/**
 * Saves the in-progress form to localStorage only (never sent anywhere) so
 * a customer who accidentally closes the tab doesn't lose their work.
 * Disabled once the form has been submitted so the just-cleared draft isn't
 * immediately re-written by a trailing debounced save.
 */
export function useDraftAutosave(
  form: UseFormReturn<ComplaintSubmission>,
  enabled: boolean,
) {
  const timeoutRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (!enabled) return

    const subscription = form.watch((values) => {
      window.clearTimeout(timeoutRef.current)
      timeoutRef.current = window.setTimeout(() => {
        try {
          window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(values))
        } catch {
          // Autosave is a convenience; submission still works without it.
        }
      }, AUTOSAVE_DEBOUNCE_MS)
    })

    return () => {
      subscription.unsubscribe()
      window.clearTimeout(timeoutRef.current)
    }
  }, [form, enabled])
}
