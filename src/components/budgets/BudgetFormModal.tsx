import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { AmountSlider } from '../ui/AmountSlider'
import { CategoryPills } from '../ui/ChoicePills'
import { roundCeiling } from '../../lib/amounts'
import { type SpendingAverage } from '../../lib/spendingHabits'
import {
  type BudgetFormValues,
  budgetCategoryOptions,
  averageMarker,
  averageHint,
} from './budgetsHelpers'

export function BudgetFormModal({
  isSaving,
  formValues,
  formError,
  availableCategories,
  average,
  onClose,
  onChange,
  onSubmit,
}: {
  isSaving: boolean
  formValues: BudgetFormValues
  formError: string
  availableCategories: typeof budgetCategoryOptions
  average: SpendingAverage | null
  onClose: () => void
  onChange: (values: BudgetFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const dialogRef = useDialogA11y<HTMLFormElement>(onClose)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-3 md:items-center">
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="budget-modal-title"
        tabIndex={-1}
        onSubmit={onSubmit}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-lg"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                Nouveau budget
              </p>

              <h2
                id="budget-modal-title"
                className="mt-1 text-slate-950 text-2xl"
              >
                Ajouter une limite mensuelle
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Choisissez une catégorie et définissez le montant maximum à ne
                pas dépasser ce mois-ci.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-stone-100 p-3 text-slate-500 transition hover:bg-stone-200 hover:text-slate-950"
              aria-label="Fermer le formulaire"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-5 p-5">
          {availableCategories.length > 0 ? (
            <>
              <CategoryPills
                categories={availableCategories}
                value={formValues.category}
                onChange={(category) => onChange({ ...formValues, category })}
              />

              <AmountSlider
                label="Budget prévu"
                value={formValues.limit}
                onChange={(limit) => onChange({ ...formValues, limit })}
                max={average ? roundCeiling(average.amount * 2) : 600}
                restingValue={average?.amount ?? 200}
                marker={averageMarker(average)}
                hint={averageHint(average)}
              />
            </>
          ) : (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
              <p className="font-black text-emerald-900">
                Tous les budgets sont déjà créés
              </p>

              <p className="mt-2 text-sm leading-6 text-emerald-800">
                Toutes les catégories disponibles possèdent déjà une limite pour
                ce mois-ci. Vous pouvez modifier directement les montants depuis
                les cartes de budgets.
              </p>
            </div>
          )}

          {formError && (
            <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
              {formError}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-stone-100 p-5 md:flex-row md:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="pop-btn pop-btn-secondary"
          >
            Annuler
          </button>

          <button
            type="submit"
            disabled={isSaving || availableCategories.length === 0}
            className="pop-btn pop-btn-primary"
          >
              {isSaving ? 'Enregistrement…' : 'Ajouter le budget'}
            </button>
        </div>
      </form>
    </div>
  )
}
