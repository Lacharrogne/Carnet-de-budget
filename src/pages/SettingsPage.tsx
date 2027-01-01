import {
  BadgeCheck,
  Coins,
  CreditCard,
  ExternalLink,
  LogOut,
  ShieldCheck,
  UserCircle,
} from 'lucide-react'

import BudgetSharingCard from '../components/settings/BudgetSharingCard'
import { useDemoMode } from '../context/DemoModeContext'
import { useAuth } from '../context/useAuth'
import { useEntitlement } from '../hooks/useEntitlement'
import { SUBSCRIPTION_HUB_URL } from '../config/subscription'
import { CURRENCIES, useCurrency } from '../lib/currencyPreference'
import PlayfulToggle from '../components/playful/PlayfulToggle'
import PushCard from '../components/playful/PushCard'
import { supabase } from '../lib/supabaseClient'
import RemindersToggle from '../components/playful/RemindersToggle'
import CursorSelector from '../components/settings/CursorSelector'

function formatDate(value: string | undefined): string {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return '—'
  }
}

export default function SettingsPage() {
  const { user, signOut } = useAuth()
  const { isDemo, exitDemo } = useDemoMode()
  const entitlement = useEntitlement()
  const { currency, setCurrency } = useCurrency()

  const subscriptionTone =
    entitlement.status === 'premium'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : entitlement.status === 'expired'
        ? 'border-rose-200 bg-rose-50 text-rose-800'
        : 'border-amber-200 bg-amber-50 text-amber-800'

  const subscriptionLabel =
    entitlement.status === 'premium'
      ? 'Abonnement actif'
      : entitlement.status === 'expired'
        ? 'Essai terminé'
        : `Essai gratuit : ${entitlement.daysLeft} jour${entitlement.daysLeft > 1 ? 's' : ''} restant${entitlement.daysLeft > 1 ? 's' : ''}`

  const subscriptionHint =
    entitlement.status === 'premium'
      ? 'Merci de votre confiance. Vous pouvez gérer ou résilier votre abonnement depuis le hub Les Carnets.'
      : entitlement.status === 'expired'
        ? 'Abonnez-vous pour continuer à suivre vos finances sans limite.'
        : 'Profitez de tout pendant l’essai. Abonnez-vous quand vous voulez pour ne rien perdre.'

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <header className="pop-hero">
        <p className="pop-eyebrow">
          Réglages
        </p>
        <h1 className="pop-title mt-1">
          {isDemo ? 'Vos préférences' : 'Votre compte'}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {isDemo
            ? 'Devise, animations et rappels, sur cet appareil.'
            : 'Gérez votre abonnement et votre devise.'}
        </p>
      </header>

      {/* Carnet d'exemple : ni adresse, ni abonnement, ni session à montrer. */}
      {isDemo && (
        <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <h2 className="text-lg text-slate-950">Vous n’avez pas encore de compte</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Vous regardez le carnet d’exemple. Avec un compte, vous notez vos propres
            chiffres et vous les retrouvez sur tous vos appareils.
          </p>
          <button type="button" onClick={exitDemo} className="pop-btn pop-btn-primary mt-4">
            Créer mon compte
          </button>
        </section>
      )}

      {/* Compte */}
      {!isDemo && (
        <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <UserCircle className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg text-slate-950">
                Compte
              </h2>
              <p className="text-sm text-slate-500">
                Vos informations de connexion.
              </p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-stone-50 px-4 py-3">
              <dt className="text-[0.65rem] font-bold uppercase tracking-wide text-slate-500">
                Adresse e-mail
              </dt>
              <dd className="mt-1 truncate text-sm font-black text-slate-950">
                {user?.email ?? '—'}
              </dd>
            </div>

            <div className="rounded-2xl bg-stone-50 px-4 py-3">
              <dt className="text-[0.65rem] font-bold uppercase tracking-wide text-slate-500">
                Membre depuis
              </dt>
              <dd className="mt-1 text-sm font-black text-slate-950">
                {formatDate(user?.created_at)}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* Budget à deux */}
      <BudgetSharingCard />

      {/* Abonnement */}
      {!isDemo && (
        <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <CreditCard className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg text-slate-950">
                Abonnement
              </h2>
              <p className="text-sm text-slate-500">
                Souscription et gestion centralisées sur Les Carnets.
              </p>
            </div>
          </div>

          <div
            className={`mt-5 flex items-center gap-3 rounded-2xl border px-4 py-3 ${subscriptionTone}`}
          >
            {entitlement.status === 'premium' ? (
              <BadgeCheck className="h-5 w-5 shrink-0" />
            ) : (
              <ShieldCheck className="h-5 w-5 shrink-0" />
            )}
            <p className="text-sm font-black">{subscriptionLabel}</p>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-600">{subscriptionHint}</p>

          <a
            href={SUBSCRIPTION_HUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="pop-btn pop-btn-soft mt-4"
          >
            {entitlement.status === 'premium'
              ? 'Gérer mon abonnement'
              : 'S’abonner'}
            <ExternalLink className="h-4 w-4" />
          </a>
        </section>
      )}

      <CursorSelector />

      <PlayfulToggle />
      <RemindersToggle />
      {user && (
        <PushCard
          db={supabase}
          carnet="budget"
          userId={user.id}
          description="Le jour d’une charge ou d’un revenu fixe, une notification vous le rappelle, même carnet fermé. Une charge trimestrielle, semestrielle ou annuelle est aussi annoncée 30 jours puis 7 jours avant. Les montants n’y sont jamais écrits."
          defaultHour={9}
        />
      )}

      {/* Devise */}
      <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Coins className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg text-slate-950">
              Devise
            </h2>
            <p className="text-sm text-slate-500">
              Utilisée pour afficher tous vos montants.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CURRENCIES.map((option) => {
            const isActive = option.code === currency.code
            return (
              <button
                key={option.code}
                type="button"
                aria-pressed={isActive}
                onClick={() => setCurrency(option.code)}
                className={[
                  'flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition',
                  isActive
                    ? 'border-emerald-300 bg-emerald-50 ring-1 ring-emerald-200'
                    : 'border-stone-200 bg-white hover:bg-stone-50',
                ].join(' ')}
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-sm font-black text-slate-700">
                    {option.symbol}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-slate-950">
                      {option.label}
                    </span>
                    <span className="block text-xs font-semibold text-slate-500">
                      {option.code}
                    </span>
                  </span>
                </span>

                {isActive && (
                  <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-700" />
                )}
              </button>
            )
          })}
        </div>
      </section>

      {/* Session */}
      {!isDemo && (
        <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg text-slate-950">
                Session
              </h2>
              <p className="text-sm text-slate-500">
                Déconnectez-vous de cet appareil.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void signOut()}
              className="pop-btn pop-btn-secondary"
            >
              <LogOut className="h-4 w-4" />
              Se déconnecter
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
