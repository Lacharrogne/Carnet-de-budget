import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import DraftNotice from '../ui/DraftNotice'
import { AmountSlider } from '../ui/AmountSlider'
import { amountOf, formatMonths, monthsToCover, roundCeiling } from '../../lib/amounts'
import { EmojiPicker } from '../ui/EmojiPicker'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { type SinkingFundFormValues } from './goalsHelpers'

export function SinkingFundFormModal({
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
  formValues: SinkingFundFormValues
  formError: string
  isEditing: boolean
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onChange: (values: SinkingFundFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)
  const remaining = Math.max(
    (amountOf(formValues.targetAmount) ?? 0) - (amountOf(formValues.currentAmount) ?? 0),
    0,
  )
  const months = monthsToCover(remaining, amountOf(formValues.monthlyContribution))

  function updateField<Field extends keyof SinkingFundFormValues>(
    field: Field,
    value: SinkingFundFormValues[Field],
  ) {
    onChange({
      ...formValues,
      [field]: value,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-3 md:items-center">
      <button
        type="button"
        aria-label="Fermer la fenêtre"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fund-modal-title"
        tabIndex={-1}
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-lg"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                {isEditing ? 'Modification' : 'Dépense à prévoir'}
              </p>

              <h2
                id="fund-modal-title"
                className="mt-1 text-slate-950 text-2xl"
              >
                {isEditing
                  ? 'Modifier cette dépense à prévoir'
                  : 'Prévoir une grosse dépense'}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Mettez un peu de côté chaque mois pour avoir la somme le moment
                venu.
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
              placeholder="🐖"
            />

            <label>
              <span className="text-sm font-bold text-slate-700">Titre</span>

              <input
                value={formValues.title}
                onChange={(event) => updateField('title', event.target.value)}
                placeholder="Ex : Noël, voiture, impôts, vacances..."
                className="pop-field mt-2"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Montant cible
              </span>

              <input
                value={formValues.targetAmount}
                onChange={(event) =>
                  updateField('targetAmount', event.target.value)
                }
                placeholder="Ex : 600"
                inputMode="decimal"
                className="pop-field mt-2"
              />
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">
                Déjà mis de côté
              </span>

              <input
                value={formValues.currentAmount}
                onChange={(event) =>
                  updateField('currentAmount', event.target.value)
                }
                placeholder="Ex : 100"
                inputMode="decimal"
                className="pop-field mt-2"
              />
            </label>
          </div>

          <AmountSlider
            label="Mise de côté chaque mois"
            value={formValues.monthlyContribution}
            onChange={(value) => updateField('monthlyContribution', value)}
            max={remaining > 0 ? Math.min(remaining, roundCeiling(remaining / 2)) : 200}
            restingValue={remaining > 0 ? remaining / 12 : 50}
            hint={
              remaining > 0 && months !== null
                ? `Somme réunie dans ${formatMonths(months)} à ce rythme.`
                : 'Indiquez le montant cible pour voir en combien de temps la somme sera réunie.'
            }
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
              {isSaving ? 'Enregistrement…' : isEditing ? 'Enregistrer les modifications' : 'Ajouter cette dépense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
