import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import DraftNotice from '../ui/DraftNotice'
import { AmountSlider } from '../ui/AmountSlider'
import { amountOf, formatMonths, monthsToCover, roundCeiling } from '../../lib/amounts'
import { EmojiPicker } from '../ui/EmojiPicker'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { type DebtFormValues } from './debtsHelpers'

export function DebtFormModal({
  isSaving,
  formValues,
  formError,
  isEditing,
  showDraftNotice,
  onDiscardDraft,
  onClose,
  onChange,
  onSubmit,
}: {
  isSaving: boolean
  formValues: DebtFormValues
  formError: string
  isEditing: boolean
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onChange: (values: DebtFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)
  const remaining = amountOf(formValues.remainingAmount) ?? 0
  const months = monthsToCover(remaining, amountOf(formValues.monthlyPayment))

  function updateField<Field extends keyof DebtFormValues>(
    field: Field,
    value: DebtFormValues[Field],
  ) {
    onChange({
      ...formValues,
      [field]: value,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 md:items-center">
      <button
        type="button"
        aria-label="Fermer la fenêtre"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/40"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="debt-modal-title"
        tabIndex={-1}
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-stone-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                {isEditing ? 'Modification' : 'Nouvelle dette'}
              </p>

              <h2
                id="debt-modal-title"
                className="mt-1 text-2xl font-black text-slate-950"
              >
                {isEditing
                  ? 'Modifier cette dette'
                  : 'Ajouter une dette à suivre'}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {isEditing
                  ? 'Modifiez le nom, les montants, la mensualité ou le taux.'
                  : 'Ajoutez un crédit, un paiement en plusieurs fois ou une dette à rembourser.'}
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

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[0.35fr_1fr]">
            <EmojiPicker
              value={formValues.emoji}
              onChange={(emoji) => updateField('emoji', emoji)}
              placeholder="💳"
            />

            <label>
              <span className="text-sm font-bold text-slate-700">
                Nom de la dette
              </span>

              <input
                value={formValues.title}
                onChange={(event) => updateField('title', event.target.value)}
                placeholder="Ex : Crédit voiture, téléphone, prêt familial..."
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Montant total
              </span>

              <input
                value={formValues.totalAmount}
                onChange={(event) =>
                  updateField('totalAmount', event.target.value)
                }
                placeholder="Ex : 6000"
                inputMode="decimal"
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">
                Montant restant
              </span>

              <input
                value={formValues.remainingAmount}
                onChange={(event) =>
                  updateField('remainingAmount', event.target.value)
                }
                placeholder="Ex : 3200"
                inputMode="decimal"
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />
            </label>
          </div>

          <AmountSlider
            label="Mensualité"
            value={formValues.monthlyPayment}
            onChange={(value) => updateField('monthlyPayment', value)}
            max={remaining > 0 ? Math.min(remaining, roundCeiling(remaining / 4)) : 500}
            restingValue={remaining > 0 ? remaining / 24 : 100}
            hint={
              remaining > 0 && months !== null
                ? `Remboursée en ${formatMonths(months)} à ce rythme (hors intérêts à venir).`
                : 'Indiquez le montant restant pour voir en combien de temps la dette sera remboursée.'
            }
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Taux d’intérêt facultatif
              </span>

              <input
                value={formValues.interestRate}
                onChange={(event) =>
                  updateField('interestRate', event.target.value)
                }
                placeholder="Ex : 3.2"
                inputMode="decimal"
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />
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
              disabled={isSaving}
              className="rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400 disabled:cursor-wait disabled:opacity-60"
            >
              {isSaving ? 'Enregistrement…' : isEditing ? 'Enregistrer les modifications' : 'Ajouter la dette'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
