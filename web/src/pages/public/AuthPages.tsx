import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { getDashboardPath, useAuth } from '../../context/AuthContext'
import { getErrorMessage } from '../../services/supabase'
import { Alert, Button, Card, Field, Input, Spinner } from '../../components/UI'

function AuthShell({ title, subtitle, children }: {
  title: string
  subtitle: string
  children: React.ReactNode
}) {
  return (
    <div className="auth-background grid min-h-[70vh] place-items-center px-4 py-8 sm:py-12">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <img src="/petopia.svg" alt="" width="44" height="44" className="mb-5" />
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </Card>
    </div>
  )
}

const validEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

function authMessage(err: unknown) {
  const { code, status } = (err ?? {}) as { code?: string; status?: number }
  if (status === 429) return 'Too many attempts. Please try again later.'
  switch (code) {
    case 'invalid_credentials': return 'Incorrect email or password.'
    case 'email_not_confirmed': return 'Confirm your email using the link in your inbox before logging in.'
    case 'user_already_exists':
    case 'email_exists': return 'This email is already registered. Log in instead.'
    default: return getErrorMessage(err, 'Please try again.')
  }
}

function PasswordField({ creating, value, onChange }: {
  creating: boolean
  value: string
  onChange: (value: string) => void
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <label htmlFor="password" className="text-sm font-medium text-slate-700">Password</label>
      <div className="relative mt-1">
        <Input id="password" name="password" type={visible ? 'text' : 'password'}
          autoComplete={creating ? 'new-password' : 'current-password'}
          minLength={creating ? 6 : undefined} required value={value}
          placeholder={creating ? 'At least 6 characters' : 'Enter your password'}
          className="pr-16" onChange={e => onChange(e.target.value)} />
        <button type="button" className="absolute inset-y-0 right-0 px-3 text-sm font-medium text-blue-700"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
      </div>
    </div>
  )
}

export function LoginPage() {
  return <AccountForm creating={false} />
}

export function RegisterPage() {
  return <AccountForm creating />
}

function AccountForm({ creating }: { creating: boolean }) {
  const { signIn, signUp, user, profile, profileLoading, loading } = useAuth()
  const { state } = useLocation()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState(state?.email ?? '')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'owner' | 'vendor'>('owner')
  const [confirmEmail, setConfirmEmail] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (loading || (user && profileLoading)) return <Spinner label="Opening your account…" />
  if (user) {
    const home = getDashboardPath(profile?.role)
    const from = state?.from
    const returning = typeof from === 'string' && from.startsWith(home + '/')
    const onboarding = creating && profile?.role === 'vendor'
    return <Navigate replace to={onboarding ? '/vendor' : returning ? from : home} />
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (creating && !fullName.trim()) return setError('Enter your name.')
    if (!validEmail.test(email.trim())) return setError('Enter a valid email address.')
    if (creating && !password.trim()) return setError('Password cannot contain only spaces.')
    setError(null)
    setBusy(true)
    try {
      if (creating) {
        const result = await signUp({ email, password, fullName, role })
        if (result === 'confirmEmail') {
          setPassword('')
          setConfirmEmail(true)
        }
      } else await signIn(email, password)
    } catch (err) {
      setError(authMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const nextState = { email, from: state?.from }
  if (creating && confirmEmail) {
    return (
      <AuthShell title="Check your email" subtitle={`Look for a confirmation link at ${email.trim()}. Check your spam folder too.`}>
        <Link to="/login" state={nextState} className="font-medium text-blue-700 hover:underline">
          Log in after confirmation
        </Link>
      </AuthShell>
    )
  }
  return (
    <AuthShell title={creating ? 'Create an account' : 'Welcome back'}
      subtitle={creating ? 'One account for the app and website.' : 'Log in with your Petopia account.'}>
      <form onSubmit={submit} onChange={() => setError(null)}>
        <fieldset className="space-y-4" disabled={busy}>
          {creating && (
            <>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Account type">
                {(['owner', 'vendor'] as const).map(type => (
                  <button key={type} type="button" aria-pressed={role === type}
                    onClick={() => setRole(type)}
                    className="rounded-lg py-2.5 text-sm font-semibold text-slate-600 aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-sm">
                    {type === 'owner' ? 'Pet owner' : 'Vendor / Services'}
                  </button>
                ))}
              </div>
              <Field label="Full name">
                <Input name="name" autoComplete="name" required value={fullName}
                  onChange={e => setFullName(e.target.value)} placeholder="Your name" />
              </Field>
            </>
          )}
          <Field label="Email">
            <Input name="email" type="email" autoComplete="username" required value={email}
              onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
          </Field>
          <PasswordField creating={creating} value={password} onChange={setPassword} />
          {!creating && (
            <div className="text-right">
              <Link to="/forgot-password" state={nextState} className="text-sm font-medium text-blue-700 hover:underline">
                Forgot password?
              </Link>
            </div>
          )}
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Please wait…' : creating ? 'Create account' : 'Log in'}
          </Button>
        </fieldset>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">
        {creating ? 'Already registered? ' : 'New to Petopia? '}
        <Link to={creating ? '/login' : '/register'} state={nextState} className="font-medium text-blue-700 hover:underline">
          {creating ? 'Log in' : 'Create an account'}
        </Link>
      </p>
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth()
  const { state } = useLocation()
  const [email, setEmail] = useState(state?.email ?? '')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validEmail.test(email.trim())) return setError('Enter a valid email address.')
    setError(null)
    setSubmitting(true)
    try {
      await requestPasswordReset(email.trim())
      setSent(true)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not send reset email.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Forgot password"
      subtitle="Enter your account email and we will send a password reset link."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        {sent && (
          <Alert tone="success">
            If an account exists for that email, a password reset link has been sent.
          </Alert>
        )}
        <Field label="Email" required>
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => { setEmail(e.target.value); setSent(false) }}
            placeholder="you@example.com"
          />
        </Field>
        <Button type="submit" className="w-full" disabled={submitting || sent}>
          {submitting ? 'Sending...' : 'Send reset link'}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm">
        <Link to="/login" state={{ ...state, email }} className="font-medium text-blue-600 hover:underline">
          Back to log in
        </Link>
      </p>
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  const { updatePassword, profile, loading, user } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!password.trim()) return setError('Password cannot contain only spaces.')
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      await updatePassword(password)
      setDone(true)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update password. Open the reset link from your email again.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <Spinner />
  if (!user || done) return (
    <AuthShell title={done ? 'Password updated' : 'Reset link unavailable'}
      subtitle={done ? 'Use your new password the next time you log in.' : 'Request a fresh link and open it in this browser.'}>
      <Link className="font-semibold text-blue-700" to={done ? getDashboardPath(profile?.role) : '/forgot-password'}>
        {done ? 'Continue to dashboard' : 'Request a new link'}
      </Link>
    </AuthShell>
  )

  return (
    <AuthShell title="Reset password" subtitle="Choose a new password for your Petopia account.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="New password" required>
          <Input
            type="password" autoComplete="new-password"
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Confirm new password" required>
          <Input
            type="password" autoComplete="new-password"
            minLength={6}
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Updating...' : 'Update password'}
        </Button>
      </form>
    </AuthShell>
  )
}
