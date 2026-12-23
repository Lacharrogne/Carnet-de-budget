import { Link } from 'react-router'
import { BarChart3, Plus, WalletCards } from 'lucide-react'

export function EmptyStatsGuide({ hasAccounts }: { hasAccounts: boolean }) {
  return (
    <section className="bg-amber-50 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className="p-3 text-amber-700 rounded-2xl border border-stone-200 bg-white">
            {hasAccounts ? (
              <BarChart3 className="h-6 w-6" />
            ) : (
              <WalletCards className="h-6 w-6" />
            )}
          </div>

          <div>
            <p className="text-sm font-semibold text-amber-700">
              Analyse en préparation
            </p>

            <h2 className="mt-1 text-xl text-amber-950">
              {hasAccounts
                ? 'Ajoutez quelques mouvements pour obtenir de vraies analyses'
                : 'Créez d’abord un compte pour commencer l’analyse'}
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-800">
              {hasAccounts
                ? 'L’analyse devient utile quand vous ajoutez des revenus, des dépenses, des budgets, des charges fixes, des objectifs ou des investissements.'
                : 'Un compte sert de base à tout le suivi financier. Ensuite, vous pourrez ajouter vos transactions et obtenir une analyse complète.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={hasAccounts ? '/transactions?action=new' : '/comptes'}
            className="pop-btn pop-btn-primary"
          >
            <Plus className="h-4 w-4" />
            {hasAccounts ? 'Ajouter une transaction' : 'Créer un compte'}
          </Link>

          {hasAccounts && (
            <Link
              to="/budgets?action=new"
              className="pop-btn pop-btn-secondary"
            >
              Créer un budget
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
