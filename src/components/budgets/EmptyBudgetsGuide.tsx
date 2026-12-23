import { PiggyBank, Plus } from 'lucide-react'

export function EmptyBudgetsGuide({
  onCreateBudget,
}: {
  onCreateBudget: () => void
}) {
  return (
    <section className="bg-amber-50 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className="p-3 text-amber-700 rounded-2xl border border-stone-200 bg-white">
            <PiggyBank className="h-6 w-6" />
          </div>

          <div>
            <p className="pop-eyebrow">
              Aucun budget pour ce mois
            </p>

            <h2 className="mt-1 text-xl text-amber-950">
              Créez vos premières limites mensuelles
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-800">
              Un budget vous dit en un coup d’œil si une catégorie est maîtrisée,
              proche de la limite ou dépassée. Il se base uniquement sur vos
              dépenses du mois&nbsp;: les revenus et les virements internes ne
              consomment pas de budget.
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
