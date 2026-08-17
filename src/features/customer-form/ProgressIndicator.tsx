interface ProgressIndicatorProps {
  currentStep: number
  steps: string[]
}

export function ProgressIndicator({ currentStep, steps }: ProgressIndicatorProps) {
  return (
    <nav aria-label="Complaint form progress" className="mb-6">
      <p className="mb-2 text-sm font-medium text-slate-600">
        Step {currentStep} of {steps.length}: {steps[currentStep - 1]}
      </p>
      <ol className="flex gap-1.5">
        {steps.map((step, index) => {
          const stepNumber = index + 1
          const isComplete = stepNumber < currentStep
          const isCurrent = stepNumber === currentStep
          return (
            <li
              key={step}
              aria-current={isCurrent ? 'step' : undefined}
              className={`h-1.5 flex-1 rounded-full ${
                isComplete || isCurrent ? 'bg-brand-primary' : 'bg-slate-200'
              }`}
            />
          )
        })}
      </ol>
    </nav>
  )
}
