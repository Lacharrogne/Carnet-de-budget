import { useState } from 'react'

import { SUBSCRIPTION_HUB_URL } from '../../config/subscription'
import { useAuth } from '../../context/useAuth'
import { useEntitlement } from '../../hooks/useEntitlement'
import { TRIAL_ENDING_DAYS } from '../../lib/reminders'

const DISMISS_KEY = 'budget-trial-banner-dismissed'

function readDismissed() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Bandeau d'essai, aligné sur les autres carnets : jours restants, ton plus
 * direct dans les derniers jours, lien vers le Hub d'abonnement. Jamais
 * affiché aux abonnés ni en mode démo (pas de compte). Masquable pour la
 * session, sauf dans les derniers jours.
 */
export default function TrialBanner() {
  const { user } = useAuth()
  const { status, daysLeft, loading } = useEntitlement()
  const [dismissed, setDismissed] = useState(readDismissed)

  if (!user || loading || status !== 'trialing') return null

  const isEnding = daysLeft <= TRIAL_ENDING_DAYS
  if (dismissed && !isEnding) return null

  const days = `${daysLeft} jour${daysLeft > 1 ? 's' : ''}`

  function dismiss() {
    setDismissed(true)
    try {
      sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // sessionStorage indisponible : masqué pour l'affichage courant.
    }
  }

  return (
    <div
      className={`pop-trial ${isEnding ? 'is-ending' : ''}`}
    >
      <span className="text-lg" aria-hidden="true">
        {isEnding ? '⏳' : '🎁'}
      </span>
      <p className="min-w-0 flex-1">
        {isEnding
          ? `Plus que ${days} d’essai : abonnez-vous pour garder votre carnet.`
          : `Essai gratuit, il vous reste ${days}.`}
      </p>
      <a
        href={SUBSCRIPTION_HUB_URL}
        className="pop-btn pop-btn-primary pop-btn-sm shrink-0"
      >
        {isEnding ? 'S’abonner' : 'Voir l’offre'}
      </a>
      {!isEnding && (
        <button
          type="button"
          onClick={dismiss}
          aria-label="Masquer ce bandeau"
          className="shrink-0 rounded-full px-2 py-1 font-bold text-slate-500 transition hover:bg-stone-100 hover:text-slate-900"
        >
          ✕
        </button>
      )}
    </div>
  )
}
