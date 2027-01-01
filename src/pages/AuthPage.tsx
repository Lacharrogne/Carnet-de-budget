import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router'
import {
  Compass,
  Lock,
  LogIn,
  Mail,
  PiggyBank,
  ShieldCheck,
  Users,
  UserPlus,
} from 'lucide-react'

import { useAuth } from '../context/useAuth'
import { useDemoMode } from '../context/DemoModeContext'
import { VITRINE_URL } from '../config/subscription'
import { accountReason } from '../lib/accountReasons'
import { useTitleName } from '../lib/pageTitle'
import { TERMS_NEEDED } from '../lib/terms'
import { TermsCheckbox } from '../components/ui/TermsCheckbox'
import BrandLogo from '../components/layout/BrandLogo'

/** Posé par le mode démo quand on clique « Créer mon compte ». */
const AUTH_INTENT_KEY = 'budget-auth-intent'

function readInitialMode(): AuthMode {
  // Lien « Créer mon compte » des pages de lescarnets.app.
  if (new URLSearchParams(window.location.search).has('inscription')) return 'sign-up'
  try {
    if (sessionStorage.getItem(AUTH_INTENT_KEY) === 'sign-up') {
      sessionStorage.removeItem(AUTH_INTENT_KEY)
      return 'sign-up'
    }
  } catch {
    /* stockage indisponible */
  }
  return 'sign-in'
}

type AuthMode = 'sign-in' | 'sign-up'

export default function AuthPage({ isVisitor }: { isVisitor: boolean }) {
  const { signIn, signUp, authError, clearAuthError } = useAuth()
  const { enterDemo } = useDemoMode()

  const [mode, setMode] = useState<AuthMode>(readInitialMode)
  // Venu pour s'inscrire : sur téléphone, le formulaire passe avant la présentation.
  // Fixé à l'ouverture, pour que rien ne bouge en changeant d'onglet.
  const { pathname } = useLocation()
  const reason = isVisitor ? accountReason(pathname) : null
  const [isFormFirst] = useState(mode === 'sign-up' || reason !== null)
  // Page réservée ouverte sans compte : on dit pourquoi avant de montrer le formulaire.
  const [isChoosing, setIsChoosing] = useState(mode === 'sign-in' && reason !== null)
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [formMessage, setFormMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isSignIn = mode === 'sign-in'
  useTitleName(isSignIn ? null : 'Créer un compte')

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode)
    setIsChoosing(false)
    setHasAcceptedTerms(false)
    setFormMessage('')
    clearAuthError()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const cleanEmail = email.trim().toLowerCase()

    setFormMessage('')
    clearAuthError()

    if (!cleanEmail) {
      setFormMessage('Veuillez renseigner votre adresse email.')
      return
    }

    if (password.length < 6) {
      setFormMessage('Le mot de passe doit contenir au moins 6 caractères.')
      return
    }

    if (!isSignIn && !hasAcceptedTerms) {
      setFormMessage(TERMS_NEEDED)
      return
    }

    try {
      setIsSubmitting(true)

      if (isSignIn) {
        await signIn(cleanEmail, password)
      } else {
        await signUp(cleanEmail, password)
        setFormMessage(
          'Compte créé ! Touchez le bouton de l’e-mail que nous venons de vous envoyer. Il n’est pas là ? Regardez dans les indésirables.',
        )
      }
    } catch {
      // Le message précis est déjà stocké dans authError.
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 px-4 py-8 text-slate-950">
      <div className="mx-auto grid grid-cols-1 min-h-[calc(100vh-4rem)] w-full max-w-6xl items-center gap-8 lg:grid-cols-[1fr_0.9fr]">
        <section className="animate-rise card-premium overflow-hidden p-6 md:p-8">
          <div className="relative">
            <div className="relative">
              <BrandLogo
                className="h-16 w-16 rounded-full shadow-md"
                fallbackTextClassName="text-xl"
              />

              <p className="pop-eyebrow mt-6">
                Carnet de budget
              </p>

              <h1 className="pop-title mt-3">
                Savoir où passe votre argent, sans tableur
              </h1>

              <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-600 md:text-base">
                Comptes, dépenses, budgets du mois, dettes, épargne et
                placements&nbsp;: tout votre argent au même endroit, sur téléphone
                comme sur ordinateur. Vos données restent privées et vous
                suivent partout.
              </p>

              <button
                type="button"
                onClick={enterDemo}
                className="pop-btn pop-btn-secondary mt-6"
              >
                <Compass className="h-4 w-4" />
                Explorer un carnet d'exemple, sans compte
              </button>

              <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl bg-emerald-50 p-4 text-emerald-900">
                  <ShieldCheck className="h-5 w-5" />
                  <p className="mt-3 text-sm font-black">Données sécurisées</p>
                  <p className="mt-1 text-xs leading-5 opacity-90">
                    Vous seul avez accès à vos données.
                  </p>
                </div>

                <div className="rounded-2xl bg-amber-50 p-4 text-amber-900">
                  <Users className="h-5 w-5" />
                  <p className="mt-3 text-sm font-black">Budget à deux</p>
                  <p className="mt-1 text-xs leading-5 opacity-90">
                    Partagez le même carnet avec un proche.
                  </p>
                </div>

                <div className="rounded-2xl bg-blue-50 p-4 text-blue-900">
                  <PiggyBank className="h-5 w-5" />
                  <p className="mt-3 text-sm font-black">Suivi complet</p>
                  <p className="mt-1 text-xs leading-5 opacity-90">
                    Comptes, budgets, objectifs et placements.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={`animate-rise card-premium p-5 md:p-6 ${isFormFirst ? 'order-first lg:order-none' : ''}`}>
          {isChoosing ? (
            <div className="py-2 text-center">
              <p className="text-4xl" aria-hidden="true">
                📔
              </p>
              <h2 className="mt-3 text-2xl text-slate-950">{reason}</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Il faut un compte pour garder ce que vous notez ici. L’essai dure 14 jours, sans
                carte bancaire. Après connexion, vous reviendrez ici.
              </p>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button type="button" onClick={() => switchMode('sign-up')} className="pop-btn pop-btn-primary pop-btn-lg">
                  Créer mon carnet
                </button>
                <button type="button" onClick={() => switchMode('sign-in')} className="pop-btn pop-btn-primary pop-btn-lg">
                  J’ai déjà un compte
                </button>
              </div>
            </div>
          ) : (
          <>
          <div className="rounded-3xl bg-stone-50 p-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => switchMode('sign-in')}
                className={`rounded-2xl px-4 py-3 text-sm font-black transition ${
                  isSignIn
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-950'
                }`}
              >
                Connexion
              </button>

              <button
                type="button"
                onClick={() => switchMode('sign-up')}
                className={`rounded-2xl px-4 py-3 text-sm font-black transition ${
                  !isSignIn
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-500 hover:text-slate-950'
                }`}
              >
                Inscription
              </button>
            </div>
          </div>

          <div className="mt-6">
            <p className="pop-eyebrow">
              {isSignIn ? 'Heureux de vous revoir' : 'Bienvenue'}
            </p>

            <h2 className="mt-2 text-slate-950 text-2xl">
              {isSignIn ? 'Connectez-vous' : 'Créez votre carnet'}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {isSignIn
                ? 'Saisissez votre email et votre mot de passe pour retrouver vos comptes.'
                : 'Un email et un mot de passe suffisent. L’essai gratuit démarre tout de suite.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label htmlFor="auth-email" className="block">
              <span className="text-sm font-bold text-slate-700">Email</span>

              <div className="mt-2 flex h-12 items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-4 transition focus-within:border-emerald-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-100">
                <Mail className="h-5 w-5 text-slate-500" />

                <input
                  id="auth-email"
                  autoComplete="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="vous@email.com"
                  className="w-full bg-transparent text-sm font-medium text-slate-950 outline-none placeholder:text-slate-400"
                />
              </div>
            </label>

            <label htmlFor="auth-password" className="block">
              <span className="text-sm font-bold text-slate-700">
                Mot de passe
              </span>

              <div className="mt-2 flex h-12 items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-4 transition focus-within:border-emerald-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-100">
                <Lock className="h-5 w-5 text-slate-500" />

                <input
                  id="auth-password"
                  autoComplete={isSignIn ? 'current-password' : 'new-password'}
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Minimum 6 caractères"
                  className="w-full bg-transparent text-sm font-medium text-slate-950 outline-none placeholder:text-slate-400"
                />
              </div>
            </label>

            {isSignIn && (
              <a
                href={`${VITRINE_URL}/#mot-de-passe`}
                className="inline-block py-1 text-sm font-bold text-emerald-700 underline"
              >
                Mot de passe oublié&nbsp;?
              </a>
            )}

            {!isSignIn && (
              <TermsCheckbox checked={hasAcceptedTerms} onChange={setHasAcceptedTerms} />
            )}

            {(formMessage || authError) && (
              <div
                className={`rounded-2xl px-4 py-3 text-sm font-bold ${
                  authError
                    ? 'border border-rose-100 bg-rose-50 text-rose-700'
                    : 'border border-emerald-100 bg-emerald-50 text-emerald-700'
                }`}
              >
                {authError || formMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || (!isSignIn && !hasAcceptedTerms)}
              className="pop-btn pop-btn-primary w-full"
            >
              {isSignIn ? (
                <LogIn className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}

              {isSubmitting
                ? 'Chargement...'
                : isSignIn
                  ? 'Se connecter'
                  : 'Créer mon compte'}
            </button>
          </form>
          </>
          )}
        </section>
      </div>
    </main>
  )
}