import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import DraftNotice from '../ui/DraftNotice'
import { EmojiPicker } from '../ui/EmojiPicker'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import type { InvestmentType } from '../../types/investment'
import { type InvestmentFormValues } from './investmentsHelpers'

export function InvestmentFormModal({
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
  formValues: InvestmentFormValues
  formError: string
  isEditing: boolean
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onChange: (values: InvestmentFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)

  function updateField<Field extends keyof InvestmentFormValues>(
    field: Field,
    value: InvestmentFormValues[Field],
  ) {
    onChange({
      ...formValues,
      [field]: value,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-3 md:items-center">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="investment-modal-title"
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-lg"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                {isEditing ? 'Modification' : 'Nouvel investissement'}
              </p>

              <h2
                id="investment-modal-title"
                className="mt-1 text-slate-950 text-2xl"
              >
                {isEditing ? 'Modifier ce placement' : 'Ajouter un placement'}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {isEditing
                  ? 'Modifiez le nom, le type, la plateforme, les montants ou la note.'
                  : 'Ajoutez un ETF, une action, une crypto ou un autre placement à suivre.'}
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
              placeholder="📈"
            />

            <label>
              <span className="text-sm font-bold text-slate-700">
                Nom du placement
              </span>

              <input
                value={formValues.title}
                onChange={(event) => updateField('title', event.target.value)}
                placeholder="Ex : MSCI World, Bitcoin, Apple..."
                className="pop-field mt-2"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Type de placement
              </span>

              <select
                value={formValues.type}
                onChange={(event) =>
                  updateField('type', event.target.value as InvestmentType)
                }
                className="pop-field mt-2"
              >
                <option value="etf">ETF</option>
                <option value="stock">Action</option>
                <option value="crypto">Crypto</option>
                <option value="real_estate">Immobilier</option>
                <option value="cash">Liquidités</option>
                <option value="other">Autre</option>
              </select>
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">
                Plateforme / enveloppe
              </span>

              <input
                value={formValues.platform}
                onChange={(event) =>
                  updateField('platform', event.target.value)
                }
                placeholder="Ex : PEA, Trade Republic, CTO..."
                className="pop-field mt-2"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Montant investi
              </span>

              <input
                value={formValues.investedAmount}
                onChange={(event) =>
                  updateField('investedAmount', event.target.value)
                }
                placeholder="Ex : 1200"
                inputMode="decimal"
                className="pop-field mt-2"
              />
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">
                Valeur actuelle
              </span>

              <input
                value={formValues.currentValue}
                onChange={(event) =>
                  updateField('currentValue', event.target.value)
                }
                placeholder="Ex : 1260"
                inputMode="decimal"
                className="pop-field mt-2"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-bold text-slate-700">
              Note facultative
            </span>

            <textarea
              value={formValues.note}
              onChange={(event) => updateField('note', event.target.value)}
              placeholder="Ex : stratégie long terme, DCA mensuel, placement risqué..."
              rows={3}
              className="pop-field mt-2 resize-none"
            />
          </label>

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
              {isSaving ? 'Enregistrement…' : isEditing ? 'Enregistrer les modifications' : 'Ajouter le placement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
