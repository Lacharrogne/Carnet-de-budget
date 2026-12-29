import { Plus } from 'lucide-react'

import Mipop from '../Mipop'

export function EmptyBudgetsGuide({
  preparedMonth,
  onCreateBudget,
}: {
  /** Nom du mois suivant, quand on le prépare. */
  preparedMonth?: string
  onCreateBudget: () => void
}) {
  return (
    <section className="bg-amber-50 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
          <Mipop nom="ticket" pose="idee" decoratif className="h-28 w-auto shrink-0 sm:h-32" />

          <div>
            <p className="pop-eyebrow">
              {preparedMonth ? `Rien de prêt pour ${preparedMonth}` : 'Aucun budget pour ce mois'}
            </p>

            <h2 className="mt-1 text-xl text-amber-950">
              {preparedMonth ? 'Fixez vos limites à l’avance' : 'Fixez un montant par catégorie pour savoir où vous en êtes'}
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-800">
              {preparedMonth
                ? 'Reprenez les budgets du mois en cours ou créez-les un par un. Ils s’appliqueront dès le 1er.'
                : 'Un budget vous dit en un coup d’œil si une catégorie est maîtrisée, proche de la limite ou dépassée. Il se base uniquement sur vos dépenses du mois\u00a0: les revenus et les virements internes ne consomment pas de budget.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCreateBudget}
          className="pop-btn pop-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Créer un budget
        </button>
      </div>
    </section>
  )
}
