import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import DraftNotice from '../ui/DraftNotice'
import { EmojiPicker } from '../ui/EmojiPicker'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import type { AccountType } from '../../types/budget'
import { type AccountFormValues } from './accountsHelpers'

export function AccountFormModal({
  isSaving,
  formValues,
  formError,
  isEditing,
  holderSuggestions,
  showDraftNotice,
  onDiscardDraft,
  onClose,
  onChange,
  onSubmit,
}: {
  isSaving: boolean
  formValues: AccountFormValues
  formError: string
  isEditing: boolean
  holderSuggestions: string[]
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onChange: (values: AccountFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)

  function updateField<Field extends keyof AccountFormValues>(
    field: Field,
    value: AccountFormValues[Field],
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
        aria-labelledby="account-modal-title"
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-stone-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                {isEditing ? 'Modification' : 'Nouveau compte'}
              </p>

              <h2
                id="account-modal-title"
                className="mt-1 text-2xl font-black text-slate-950"
              >
                {isEditing
                  ? 'Modifier ce compte'
                  : 'Ajouter un compte bancaire'}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {isEditing
                  ? 'Modifiez le nom, le type, l’emoji ou le solde du compte.'
                  : 'Ajoutez un compte courant, un livret, des espèces ou un compte d’investissement.'}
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
              placeholder="🏦"
            />

            <label>
              <span className="text-sm font-bold text-slate-700">
                Nom du compte
              </span>

              <input
                value={formValues.name}
                onChange={(event) => updateField('name', event.target.value)}
                placeholder="Ex : Compte courant, Livret A, PEA..."
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Type de compte
              </span>

              <select
                value={formValues.type}
                onChange={(event) =>
                  updateField('type', event.target.value as AccountType)
                }
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:bg-white focus:shadow-md"
              >
                <option value="current">Compte courant</option>
                <option value="savings">Épargne</option>
                <option value="cash">Espèces</option>
                <option value="investment">Investissement</option>
              </select>
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">
                Solde actuel
              </span>

              <input
                value={formValues.balance}
                onChange={(event) => updateField('balance', event.target.value)}
                placeholder="Ex : 1250"
                inputMode="decimal"
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-bold text-slate-700">
              Titulaire <span className="font-medium text-slate-500">(facultatif)</span>
            </span>

            <input
              value={formValues.holder}
              onChange={(event) => updateField('holder', event.target.value)}
              list="account-holders"
              placeholder="Ex : Alex, Sam, Commun…"
              className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
            />

            <datalist id="account-holders">
              {holderSuggestions.map((holder) => (
                <option key={holder} value={holder} />
              ))}
            </datalist>

            <p className="mt-1.5 text-xs text-slate-500">
              Pour séparer vos comptes par personne (ex. Alex / Sam /
              Commun).
            </p>
          </label>

          {isEditing && (
            <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-semibold leading-6 text-amber-800">
              Le solde peut être ajusté manuellement, mais les revenus,
              dépenses et virements modifient aussi ce solde automatiquement.
            </div>
          )}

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
              {isSaving ? 'Enregistrement…' : isEditing ? 'Enregistrer les modifications' : 'Ajouter le compte'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
