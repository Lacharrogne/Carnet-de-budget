import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import DraftNotice from '../ui/DraftNotice'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import type { Account, BudgetCategoryId } from '../../types/budget'
import {
  type RecurringPaymentFormValues,
  recurringCategoryOptions,
} from './recurringHelpers'

export function RecurringPaymentFormModal({
  formValues,
  formError,
  accounts,
  isEditing,
  showDraftNotice,
  onDiscardDraft,
  onClose,
  onChange,
  onSubmit,
}: {
  formValues: RecurringPaymentFormValues
  formError: string
  accounts: Account[]
  isEditing: boolean
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onChange: (values: RecurringPaymentFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const selectedCategory =
    recurringCategoryOptions.find(
      (category) => category.id === formValues.category,
    ) ?? recurringCategoryOptions[0]

  const isIncome = formValues.type === 'income'

  function updateField<Field extends keyof RecurringPaymentFormValues>(
    field: Field,
    value: RecurringPaymentFormValues[Field],
  ) {
    onChange({
      ...formValues,
      [field]: value,
    })
  }

  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-3 md:items-center">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recurring-modal-title"
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-stone-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                {isEditing
                  ? 'Modification'
                  : isIncome
                    ? 'Nouveau revenu récurrent'
                    : 'Nouvelle charge fixe'}
              </p>

              <h2
                id="recurring-modal-title"
                className="mt-1 text-2xl font-black text-slate-950"
              >
                {isEditing
                  ? isIncome
                    ? 'Modifier ce revenu récurrent'
                    : 'Modifier cette charge fixe'
                  : isIncome
                    ? 'Ajouter un revenu récurrent'
                    : 'Ajouter une charge fixe'}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {isIncome
                  ? 'Salaire, aide ou tout revenu qui revient chaque mois.'
                  : 'Abonnement, loyer, assurance ou prélèvement mensuel.'}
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

        <form onSubmit={onSubmit} className="space-y-5 p-5">
          {showDraftNotice && !isEditing && (
            <DraftNotice onDiscard={onDiscardDraft} />
          )}

          <div className="rounded-[1.5rem] border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center gap-4">
              <div className="rounded-2xl bg-white p-4">
                <span className="text-3xl">{selectedCategory.emoji}</span>
              </div>

              <div>
                <p className="font-black text-slate-950">
                  {selectedCategory.name}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {selectedCategory.description}
                </p>
              </div>
            </div>
          </div>

          <div>
            <span className="text-sm font-bold text-slate-700">Nature</span>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateField('type', 'expense')}
                aria-pressed={!isIncome}
                className={`rounded-2xl border px-4 py-3 text-sm font-bold transition ${
                  !isIncome
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-stone-200 bg-stone-50 text-slate-500 hover:bg-stone-100'
                }`}
              >
                Charge (sortie)
              </button>

              <button
                type="button"
                onClick={() => updateField('type', 'income')}
                aria-pressed={isIncome}
                className={`rounded-2xl border px-4 py-3 text-sm font-bold transition ${
                  isIncome
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-stone-200 bg-stone-50 text-slate-500 hover:bg-stone-100'
                }`}
              >
                Revenu (entrée)
              </button>
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-bold text-slate-700">Nom</span>

            <input
              value={formValues.title}
              onChange={(event) => updateField('title', event.target.value)}
              placeholder={
                isIncome
                  ? 'Ex : Salaire, allocation...'
                  : 'Ex : Netflix, loyer, assurance...'
              }
              className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Montant mensuel
              </span>

              <input
                value={formValues.amount}
                onChange={(event) => updateField('amount', event.target.value)}
                placeholder="Ex : 14"
                inputMode="decimal"
                aria-label="Montant mensuel en euros"
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">
                Jour du mois
              </span>

              <input
                value={formValues.dayOfMonth}
                onChange={(event) =>
                  updateField('dayOfMonth', event.target.value)
                }
                placeholder="Ex : 5"
                inputMode="numeric"
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Catégorie
              </span>

              <select
                value={formValues.category}
                onChange={(event) =>
                  updateField('category', event.target.value as BudgetCategoryId)
                }
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:bg-white focus:shadow-md"
              >
                {recurringCategoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.emoji} {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">Compte</span>

              <select
                value={formValues.accountId}
                onChange={(event) =>
                  updateField('accountId', event.target.value)
                }
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:bg-white focus:shadow-md"
              >
                <option value="">Choisir un compte</option>

                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.emoji} {account.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {formError && (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 md:flex-row md:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-stone-100 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-stone-200"
            >
              Annuler
            </button>

            <button
              type="submit"
              className="rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400"
            >
              {isEditing
                ? 'Enregistrer les modifications'
                : 'Ajouter la charge fixe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
