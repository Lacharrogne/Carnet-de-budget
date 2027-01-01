import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'

import { useAuth } from '../../context/useAuth'
import { useDemoMode } from '../../context/DemoModeContext'
import { usePageTitle } from '../../lib/pageTitle'
import AuthPage from '../../pages/AuthPage'

export default function AuthGate({ children }: { children: ReactNode }) {
  const { user, isAuthLoading } = useAuth()
  const { isDemo } = useDemoMode()
  const { pathname } = useLocation()
  // Sans compte, chaque adresse montre l'inscription ou la connexion.
  usePageTitle(!user && !isAuthLoading && !isDemo ? '/auth' : pathname)
  // Se déconnecter n'est pas arriver en visiteur : pas d'invitation à créer un compte.
  const [hadUser, setHadUser] = useState(false)
  if (user && !hadUser) setHadUser(true)

  if (isAuthLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-stone-50 px-4">
        <div className="bg-white text-center rounded-3xl shadow-md p-6 md:p-8">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-stone-100 border-t-emerald-700" />

          <h1 className="pop-title mt-5">
            Chargement du carnet
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Ouverture de votre carnet…
          </p>
        </div>
      </main>
    )
  }

  if (!user) {
    if (isDemo) {
      return children
    }
    return <AuthPage isVisitor={!hadUser} />
  }

  return children
}