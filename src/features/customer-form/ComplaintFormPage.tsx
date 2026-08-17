import { useEffect, useState } from 'react'
import { useNavigate, useBlocker } from 'react-router-dom'
import { FormProvider, useForm, type Path } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  complaintSubmissionSchema,
  type ComplaintSubmission,
} from '@/schemas/complaint.schema'
import { branding } from '@/config/branding'
import { useAnonymousAuth } from '@/features/auth/useAnonymousAuth'
import { submitComplaint } from '@/lib/firestore/complaints'
import { Button } from '@/components/ui/Button'
import { ProgressIndicator } from './ProgressIndicator'
import { complaintFormDefaults } from './formDefaults'
import { clearDraft, readDraft, useDraftAutosave } from './draftStorage'
import { StepCustomer } from './steps/StepCustomer'
import { StepProduct } from './steps/StepProduct'
import { StepComplaint } from './steps/StepComplaint'
import { StepReview } from './steps/StepReview'

const STEP_LABELS = [
  'Your details',
  'Product details',
  'The complaint',
  'Review & submit',
]

const STEP_FIELDS: Record<number, Path<ComplaintSubmission>[]> = {
  1: [
    'customer.name',
    'customer.email',
    'customer.phone',
    'customer.preferredContactMethod',
    'customer.companyName',
    'customer.location',
  ],
  2: [
    'product.productName',
    'product.skuOrModelNumber',
    'product.batchLotSerialNumber',
    'product.dateOfPurchase',
    'product.invoiceNumber',
    'product.storeOrLocation',
  ],
  3: [
    'complaint.summary',
    'complaint.category',
    'complaint.dateIssueDiscovered',
    'complaint.quantityAffected',
    'complaint.productStillUsable',
    'complaint.injuryOccurred',
    'complaint.injuryExplanation',
    'complaint.evidenceLinks',
  ],
  4: ['consentConfirmed'],
}

export default function ComplaintFormPage() {
  const navigate = useNavigate()
  const { user, isLoading: authLoading, error: authError } = useAnonymousAuth()

  // Computed once, synchronously, on the first render — not in an effect —
  // so the form's very first render already reflects any restored draft
  // instead of rendering empty and then jumping to the draft a tick later.
  const [initialFormState] = useState(() => {
    const draft = readDraft()
    return draft
      ? { values: draft, wasRestored: true }
      : { values: complaintFormDefaults, wasRestored: false }
  })

  const form = useForm<ComplaintSubmission>({
    resolver: zodResolver(complaintSubmissionSchema),
    defaultValues: initialFormState.values,
    mode: 'onBlur',
  })

  const [step, setStep] = useState(1)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [draftRestored, setDraftRestored] = useState(initialFormState.wasRestored)

  useDraftAutosave(form, !hasSubmitted)

  // Browser tab close / refresh.
  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (form.formState.isDirty && !hasSubmitted) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [form.formState.isDirty, hasSubmitted])

  // In-app navigation (clicking a link, pressing back, etc.).
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      form.formState.isDirty &&
      !hasSubmitted &&
      currentLocation.pathname !== nextLocation.pathname,
  )

  function handleDiscardDraft() {
    clearDraft()
    form.reset(complaintFormDefaults)
    setDraftRestored(false)
    setStep(1)
  }

  async function handleNext() {
    if (step === 3) {
      const filtered = form
        .getValues('complaint.evidenceLinks')
        .filter((link) => link.trim() !== '')
      form.setValue('complaint.evidenceLinks', filtered)
    }
    const isValid = await form.trigger(STEP_FIELDS[step])
    if (isValid) {
      setStep((current) => current + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function handleBack() {
    setStep((current) => Math.max(1, current - 1))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function onValidSubmit(data: ComplaintSubmission) {
    if (!user) {
      setSubmitError('Still connecting securely. Please wait a moment and try again.')
      return
    }
    setSubmitError(null)
    try {
      const result = await submitComplaint(data, user.uid)
      setHasSubmitted(true)
      clearDraft()
      navigate(`/complaint/success/${result.referenceNumber}`)
    } catch {
      setSubmitError(
        'Something went wrong while submitting your complaint. Please check your connection and try again.',
      )
    }
  }

  const isLastStep = step === STEP_LABELS.length

  return (
    <div className="mx-auto min-h-full max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="text-xl font-semibold text-slate-900">
        {branding.companyName} complaint form
      </h1>

      <ProgressIndicator currentStep={step} steps={STEP_LABELS} />

      {draftRestored && (
        <div className="mb-5 flex items-start justify-between gap-3 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          <p>We restored your unfinished complaint from your last visit.</p>
          <button
            type="button"
            onClick={handleDiscardDraft}
            className="shrink-0 font-medium underline"
          >
            Discard and start over
          </button>
        </div>
      )}

      {authError && (
        <div className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {authError}
        </div>
      )}

      {blocker.state === 'blocked' && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="leave-form-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg">
            <h2 id="leave-form-title" className="text-base font-semibold text-slate-900">
              Leave this form?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              You have unsaved changes. Your progress is saved automatically in this
              browser, but if you leave now some information you typed may not be part of
              the saved draft yet.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => blocker.reset?.()}>
                Stay on this page
              </Button>
              <Button variant="danger" onClick={() => blocker.proceed?.()}>
                Leave
              </Button>
            </div>
          </div>
        </div>
      )}

      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onValidSubmit)} noValidate>
          {step === 1 && <StepCustomer />}
          {step === 2 && <StepProduct />}
          {step === 3 && <StepComplaint />}
          {step === 4 && <StepReview onEditStep={setStep} />}

          {submitError && (
            <div
              role="alert"
              className="mt-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              {submitError}
            </div>
          )}

          <div className="mt-6 flex justify-between gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={handleBack}
              disabled={step === 1}
            >
              Back
            </Button>
            {isLastStep ? (
              <Button
                type="submit"
                disabled={form.formState.isSubmitting || authLoading}
                aria-busy={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? 'Submitting…' : 'Submit complaint'}
              </Button>
            ) : (
              <Button type="button" onClick={handleNext}>
                Next
              </Button>
            )}
          </div>
        </form>
      </FormProvider>
    </div>
  )
}
