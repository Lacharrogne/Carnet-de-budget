import { Link } from 'react-router'
import { CalendarDays, Plus, Repeat2, WalletCards } from 'lucide-react'

export function EmptyCalendarGuide({ hasAccounts }: { hasAccounts: boolean }) {
  return (
    <section className="bg-amber-50 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className="p-3 text-amber-700 rounded-2xl border border-stone-200 bg-white">
            {hasAccounts ? (
              <CalendarDays className="h-6 w-6" />
            ) : (
              <WalletCards className="h-6 w-6" />
            )}
          </div>

          <div>
            <p className="text-sm font-semibold text-amber-700">
              Calendrier vide
            </p>

            <h2 className="mt-1 text-xl text-amber-950">
              {hasAccounts
                ? 'Ajoutez des mouvements pour alimenter votre calendrier'
                : 'Créez d’abord un compte pour commencer votre suivi'}
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-800">
              {hasAccounts
                ? 'Le calendrier affichera vos transactions datées et vos charges fixes actives. Ajoutez une transaction ou un abonnement pour visualiser votre mois.'
                : 'Une transaction ou une charge fixe doit être reliée à un compte. Commencez par créer votre premier compte, puis ajoutez vos mouvements.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={hasAccounts ? '/transactions?action=new' : '/comptes'}
            className="pop-btn pop-btn-primary"
          >
            <Plus className="h-4 w-4" />
            {hasAccounts ? 'Nouvelle transaction' : 'Créer un compte'}
          </Link>

          {hasAccounts && (
            <Link
              to="/abonnements?action=new"
              className="pop-btn pop-btn-secondary"
            >
              <Repeat2 className="h-4 w-4" />
              Ajouter une charge fixe
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
