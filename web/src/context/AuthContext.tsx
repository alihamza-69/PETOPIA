import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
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
  signIn: (email: string, password: string) => Promise<void>
  signUp: (params: {
    email: string
    password: string
    fullName: string
    role: Exclude<UserRole, 'admin'>
  }) => Promise<'signedIn' | 'confirmEmail'>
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

  const request = useRef(0)
  const userId = session?.user.id
  const loadProfile = useCallback(async () => {
    const current = ++request.current
    setProfileError(null)
    if (!userId) {
      setProfile(null)
      setProfileLoading(false)
      return
    }
    setProfileLoading(true)
    try {
      const data = await fetchProfile(userId)
      if (current !== request.current) return
      setProfile(data)
      if (!data) setProfileError('We couldn’t find your profile. Try signing in again.')
    } catch {
      if (current !== request.current) return
      setProfileError('Couldn’t load your profile. Check your connection and try again.')
    } finally {
      if (current === request.current) setProfileLoading(false)
    }
  }, [userId])

  useEffect(() => {
    // Supabase emits INITIAL_SESSION as well as subsequent sign-ins and sign-outs.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, next) => {
      setSession(next)
      setLoading(false)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    void loadProfile()
    return () => { request.current++ }
  }, [loadProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error
  }, [])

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
          emailRedirectTo: window.location.origin + '/login',
          data: {
            full_name: fullName.trim(),
            role: safeRole,
          },
        },
      })
      if (error) throw error
      return data.session ? 'signedIn' as const : 'confirmEmail' as const
    },
    [],
  )

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) throw error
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

  const currentProfile = profile?.id === userId ? profile : null

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile: currentProfile,
        loading,
        profileLoading: profileLoading || Boolean(userId && !currentProfile && !profileError),
        profileError,
        signIn,
        signUp,
        signOut,
        requestPasswordReset,
        updatePassword,
        refreshProfile: loadProfile,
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
