import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import DraftNotice from '../ui/DraftNotice'
import { AccountPills, CategoryPills } from '../ui/ChoicePills'
import { PopSlider } from '../ui/PopSlider'
import { amountOf } from '../../lib/amounts'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { followUse } from '../../lib/accountChoice'
import type { Account, RecurringPayment, RecurringType } from '../../types/budget'
import {
  recurringUse,
  type RecurringPaymentFormValues,
} from './recurringHelpers'

export function RecurringPaymentFormModal({
  isSaving,
  formValues,
  formError,
  accounts,
  payments,
  isEditing,
  showDraftNotice,
  onDiscardDraft,
  onClose,
  onChange,
  onSubmit,
}: {
  isSaving: boolean
  formValues: RecurringPaymentFormValues
  formError: string
  accounts: Account[]
  /** Charges déjà notées, pour proposer le dernier compte utilisé. */
  payments: RecurringPayment[]
  isEditing: boolean
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onChange: (values: RecurringPaymentFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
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

  function updateType(type: RecurringType) {
    onChange({
      ...formValues,
      type,
      accountId: isEditing
        ? formValues.accountId
        : followUse(formValues.accountId, recurringUse(formValues.type), recurringUse(type), accounts, { payments }).accountId,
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
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-lg"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                {isEditing
                  ? 'Modification'
                  : isIncome
                    ? 'Nouveau revenu récurrent'
                    : 'Nouvelle charge fixe'}
              </p>

              <h2
                id="recurring-modal-title"
                className="mt-1 text-slate-950 text-2xl"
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

          <div>
            <span className="text-sm font-bold text-slate-700">Nature</span>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateType('expense')}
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
                onClick={() => updateType('income')}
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
              className="pop-field mt-2"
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
                className="pop-field mt-2"
              />
            </label>

            <PopSlider
              label="Jour du mois"
              value={amountOf(formValues.dayOfMonth)}
              min={1}
              max={31}
              step={1}
              format={(day) => (day === 1 ? 'le 1er' : `le ${day}`)}
              onChange={(day) => updateField('dayOfMonth', String(day))}
              text={{
                value: formValues.dayOfMonth,
                onChange: (day) => updateField('dayOfMonth', day),
                inputMode: 'numeric',
                placeholder: '1 à 31',
              }}
            />
          </div>

          <CategoryPills
            value={formValues.category}
            onChange={(category) => updateField('category', category)}
          />

          <AccountPills
            label="Compte"
            accounts={accounts}
            value={formValues.accountId}
            onChange={(accountId) => updateField('accountId', accountId)}
          />

          {formError && (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 md:flex-row md:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="pop-btn pop-btn-secondary"
            >
              Annuler
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="pop-btn pop-btn-primary"
            >
              {isSaving ? 'Enregistrement…' : isEditing
                ? 'Enregistrer les modifications'
                : 'Ajouter la charge fixe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
