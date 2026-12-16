import { CheckCircle2, Users, X } from 'lucide-react'
import { Link } from 'react-router'

import { useAuth } from '../../context/useAuth'
import { useBudgetSpace } from '../../context/useBudgetSpace'
import { displayName } from '../../lib/budgetSharing'

/**
 * Bandeau « Budget à deux » : rappelle quel carnet est ouvert quand ce n'est
 * pas le sien (pour ne jamais saisir une dépense au mauvais endroit), et
 * annonce le résultat d'une invitation qu'on vient d'ouvrir.
 */
export default function SharedBudgetBar() {
  const { user } = useAuth()
  const {
    isSharedView,
    activeOwnerEmail,
    switchTo,
    joinNotice,
    dismissJoinNotice,
  } = useBudgetSpace()

  if (!user) return null

  return (
    <>
      {joinNotice ? (
        <div
          role="status"
          className={`mb-4 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
            joinNotice.kind === 'joined'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {joinNotice.kind === 'joined' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : null}
          <p className="min-w-0 flex-1 font-semibold">
            {joinNotice.kind === 'joined'
              ? `Bienvenue ! Vous tenez maintenant le carnet de ${displayName(joinNotice.ownerEmail)}. Tout ce que vous saisissez y est partagé.`
              : joinNotice.message}
          </p>
          <button
            type="button"
            onClick={dismissJoinNotice}
            aria-label="Fermer"
            className="shrink-0 rounded-lg p-1 transition hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {isSharedView ? (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm text-emerald-900">
          <Users className="h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1 font-semibold">
            Carnet partagé de {displayName(activeOwnerEmail)}
          </p>
          <span className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => switchTo(user.id)}
              className="rounded-xl px-3 py-1 text-xs font-bold transition hover:bg-emerald-100"
            >
              Revenir au mien
            </button>
            <Link
              to="/reglages"
              className="rounded-xl px-3 py-1 text-xs font-bold transition hover:bg-emerald-100"
            >
              Gérer
            </Link>
          </span>
        </div>
      ) : null}
    </>
  )
}
