import { useSyncExternalStore } from 'react'

import { useAuth } from '../../context/useAuth'
import { useBudgetData } from '../../context/useBudgetData'
import { isNetworkDown, subscribeNetwork } from '../../lib/networkState'

/** Prévient que l'écran montre une copie, ou que des mouvements attendent de partir. */
export default function OfflineNotice() {
  const { authError } = useAuth()
  const { isCopy, waitingCount, refusedIds } = useBudgetData()
  const isOffline = useSyncExternalStore(subscribeNetwork, isNetworkDown)

  let title = ''
  let detail = ''
  if (authError && isOffline) {
    title = 'Déconnexion impossible.'
    detail = authError
  } else if (refusedIds.length > 0) {
    title = 'Envoi refusé.'
    detail =
      'Un mouvement noté sans réseau n’a pas été accepté par votre compte. Corrigez-le ou supprimez-le dans Transactions.'
  } else if (waitingCount > 0) {
    title = isOffline || isCopy ? 'Pas de réseau.' : 'En attente d’envoi.'
    detail =
      waitingCount > 1
        ? `${waitingCount} mouvements sont gardés sur cet appareil et partiront au retour du réseau.`
        : '1 mouvement est gardé sur cet appareil et partira au retour du réseau.'
  } else if (isOffline || isCopy) {
    title = 'Pas de réseau.'
    detail =
      'Vous voyez la dernière copie de votre carnet. Vous pouvez noter une dépense, un revenu ou un virement.'
  }
  if (!title) return null

  return (
    <p
      role="status"
      className="mb-6 rounded-2xl border border-slate-950 bg-amber-100 px-4 py-3 text-sm font-semibold leading-6 text-slate-950"
    >
      <span className="font-black">{title}</span> {detail}
    </p>
  )
}
