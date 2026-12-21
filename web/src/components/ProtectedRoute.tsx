import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getDashboardPath, useAuth } from '../context/AuthContext'
import { useState } from 'react'
import type { UserRole } from '../types'
import { Alert, Button, Card, Spinner } from './UI'

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[]
  children: ReactNode
}) {
  const { user, profile, loading, profileLoading, profileError, refreshProfile, signOut } =
    useAuth()
  const [signOutError, setSignOutError] = useState(false)
  const location = useLocation()

  if (loading || (user && profileLoading && !profile)) {
    return <Spinner label="Checking session..." />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Card className="space-y-4">
          <h1 className="text-lg font-bold text-slate-900">Unable to load profile</h1>
          <Alert tone="error">
            {profileError ?? 'Your account profile could not be retrieved. Please try again.'}
          </Alert>
          {signOutError && <Alert tone="error">Couldn’t log out. Please try again.</Alert>}
          <div className="flex gap-2">
            <Button onClick={() => void refreshProfile()}>Retry</Button>
            <Button
              variant="secondary"
              onClick={() => void signOut().catch(() => setSignOutError(true))}
            >
              Log out
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return <Navigate to={getDashboardPath(profile.role)} replace />
  }

  return <>{children}</>
}
