import { pausePush } from '../lib/push'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'

import { acceptedTerms } from '../lib/terms'
import { authErrorMessage } from '../lib/authErrors'
import { forgetBudgetCopies } from '../lib/budgetCopy'
import { readStoredSession, supabase } from '../lib/supabaseClient'
import { AuthContext, type AuthContextValue } from './AuthContextDefinition'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => readStoredSession())
  const [user, setUser] = useState<User | null>(session?.user ?? null)
  const [isAuthLoading, setIsAuthLoading] = useState(user === null)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let isMounted = true

    function show(next: Session | null) {
      setSession(next)
      // Même personne, même fiche : garder l'objet évite de tout recharger.
      setUser((current) =>
        current && next?.user.id === current.id && next.user.updated_at === current.updated_at
          ? current
          : (next?.user ?? null),
      )
      setIsAuthLoading(false)
    }

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession()

      if (!isMounted) {
        return
      }

      if (error) {
        setAuthError(authErrorMessage(error.message))
      }

      // Session expirée et réseau absent : la personne reste connectée.
      show(data.session ?? readStoredSession())
    }

    loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      show(nextSession ?? (event === 'SIGNED_OUT' ? null : readStoredSession()))
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  /** À n'appeler qu'une fois les conditions acceptées dans le formulaire. */
  async function signUp(email: string, password: string) {
    setAuthError('')

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: acceptedTerms() },
    })

    if (error) {
      setAuthError(authErrorMessage(error.message))
      throw error
    }
  }

  async function signIn(email: string, password: string) {
    setAuthError('')

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setAuthError(authErrorMessage(error.message))
      throw error
    }
  }

  async function signOut() {
    setAuthError('')

    const needsNetwork = 'Elle demande du réseau. Réessayez une fois connecté.'
    // Sans réseau, la demande resterait en suspens puis déconnecterait plus tard, par surprise.
    if (!navigator.onLine) {
      setAuthError(needsNetwork)
      return
    }

    const userId = readStoredSession()?.user.id
    await pausePush(supabase)
    const { error } = await supabase.auth.signOut({ scope: 'local' })

    if (error && readStoredSession()) {
      setAuthError(needsNetwork)
      return
    }

    // Les mouvements pas encore envoyés restent rangés pour cette personne.
    if (userId) forgetBudgetCopies(userId)
  }

  function clearAuthError() {
    setAuthError('')
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      isAuthLoading,
      authError,
      signUp,
      signIn,
      signOut,
      clearAuthError,
    }),
    [session, user, isAuthLoading, authError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}