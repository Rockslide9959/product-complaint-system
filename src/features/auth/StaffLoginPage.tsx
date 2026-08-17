import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FirebaseError } from 'firebase/app'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { Link, useLocation, useNavigate, type Location } from 'react-router-dom'
import { auth } from '@/config/firebase'
import { branding } from '@/config/branding'
import { TextField } from '@/components/ui/TextField'
import { Button } from '@/components/ui/Button'
import { useStaffAuth } from './useStaffAuth'

const staffLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

type StaffLoginValues = z.infer<typeof staffLoginSchema>

function getAuthErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Incorrect email or password.'
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a moment and try again.'
      case 'auth/user-disabled':
        return 'This account has been disabled. Contact your administrator.'
      case 'auth/network-request-failed':
        return 'Network error. Please check your connection and try again.'
      default:
        return 'Something went wrong signing you in. Please try again.'
    }
  }
  return 'Something went wrong signing you in. Please try again.'
}

interface LocationState {
  from?: Location
}

export default function StaffLoginPage() {
  const { status, deniedReason } = useStaffAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StaffLoginValues>({
    resolver: zodResolver(staffLoginSchema),
    defaultValues: { email: '', password: '' },
  })

  useEffect(() => {
    if (status === 'authorized') {
      const state = location.state as LocationState | null
      const redirectTo = state?.from
        ? `${state.from.pathname}${state.from.search}`
        : '/staff/dashboard'
      navigate(redirectTo, { replace: true })
    }
  }, [status, location.state, navigate])

  async function onSubmit(values: StaffLoginValues) {
    setFormError(null)
    try {
      await signInWithEmailAndPassword(auth, values.email, values.password)
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-4 py-16 sm:px-6">
      <h1 className="text-center text-xl font-semibold text-slate-900">
        {branding.companyName} staff sign in
      </h1>
      <p className="mt-1 text-center text-sm text-slate-600">
        For approved staff members only.
      </p>

      {deniedReason && (
        <div
          role="alert"
          className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
        >
          {deniedReason}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
        <TextField
          label="Email address"
          type="email"
          autoComplete="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password?.message}
          {...register('password')}
        />

        {formError && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {formError}
          </div>
        )}

        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <Link to="/" className="mt-6 text-center text-sm text-slate-500 hover:underline">
        Back to home
      </Link>
    </div>
  )
}
