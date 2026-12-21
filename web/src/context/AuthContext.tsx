import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../services/supabase'
import { fetchProfile } from '../services/api'
import type { Profile, UserRole } from '../types'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  profileLoading: boolean
  profileError: string | null
  signIn: (email: string, password: string) => Promise<Profile | null>
  signUp: (params: {
    email: string
    password: string
    fullName: string
    role: Exclude<UserRole, 'admin'>
  }) => Promise<{ needsEmailConfirmation: boolean }>
  signOut: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<void>
  updatePassword: (newPassword: string) => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const loadProfile = useCallback(async (userId: string | null) => {
    if (!userId) {
      setProfile(null)
      setProfileError(null)
      setProfileLoading(false)
      return null
    }
    setProfileLoading(true)
    setProfileError(null)
    try {
      const data = await fetchProfile(userId)
      setProfile(data)
      if (!data) {
        setProfileError('Profile record not found for this account.')
      }
      return data
    } catch (err) {
      setProfile(null)
      setProfileError(
        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
          ? err.message
          : 'Unable to load your profile.',
      )
      return null
    } finally {
      setProfileLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(async ({ data: { session: initial } }) => {
      if (!active) return
      setSession(initial)
      await loadProfile(initial?.user?.id ?? null)
      if (active) setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      // Avoid blocking Supabase's auth callback with async DB work directly.
      window.setTimeout(() => {
        if (active) void loadProfile(nextSession?.user?.id ?? null)
      }, 0)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadProfile])

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) throw error
      setSession(data.session)
      return loadProfile(data.user.id)
    },
    [loadProfile],
  )

  const signUp = useCallback(
    async ({
      email,
      password,
      fullName,
      role,
    }: {
      email: string
      password: string
      fullName: string
      role: Exclude<UserRole, 'admin'>
    }) => {
      const safeRole = role === 'vendor' ? 'vendor' : 'owner'
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            role: safeRole,
          },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      })
      if (error) throw error
      if (data.session) {
        setSession(data.session)
        await loadProfile(data.session.user.id)
      }
      return { needsEmailConfirmation: !data.session }
    },
    [loadProfile],
  )

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setSession(null)
    setProfile(null)
    setProfileError(null)
  }, [])

  const requestPasswordReset = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw error
  }, [])

  const updatePassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
  }, [])

  const refreshProfile = useCallback(async () => {
    await loadProfile(session?.user?.id ?? null)
  }, [loadProfile, session?.user?.id])

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        profileLoading,
        profileError,
        signIn,
        signUp,
        signOut,
        requestPasswordReset,
        updatePassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export function getDashboardPath(role?: UserRole | null): string {
  if (role === 'admin') return '/admin'
  if (role === 'vendor') return '/vendor'
  return '/owner'
}
