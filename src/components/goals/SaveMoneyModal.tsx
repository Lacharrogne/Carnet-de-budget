import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import DraftNotice from '../ui/DraftNotice'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import type { Account } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  type SaveMoneyFormValues,
  type SaveMoneyTarget,
  getProgress,
  getRemainingAmount,
  getSaveMoneyTargetTitle,
  getSaveMoneyTargetEmoji,
  getSaveMoneyTargetCurrentAmount,
  getSaveMoneyTargetTargetAmount,
} from './goalsHelpers'

export function SaveMoneyModal({
  target,
  accounts,
  formValues,
  formError,
  showDraftNotice,
  onDiscardDraft,
  onClose,
  onChange,
  onSubmit,
}: {
  target: SaveMoneyTarget
  accounts: Account[]
  formValues: SaveMoneyFormValues
  formError: string
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onChange: (values: SaveMoneyFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)
  const currentAmount = getSaveMoneyTargetCurrentAmount(target)
  const targetAmount = getSaveMoneyTargetTargetAmount(target)
  const remainingAmount = getRemainingAmount(currentAmount, targetAmount)
  const progress = getProgress(currentAmount, targetAmount)

  function updateField<Field extends keyof SaveMoneyFormValues>(
    field: Field,
    value: SaveMoneyFormValues[Field],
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
        aria-labelledby="setaside-modal-title"
        tabIndex={-1}
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-stone-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Mise de côté
              </p>

              <h2
                id="setaside-modal-title"
                className="mt-1 text-2xl font-black text-slate-950"
              >
                Mettre de côté depuis un compte
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                L’argent sera retiré du compte choisi, ajouté à votre objectif,
                et une transaction d’épargne sera créée.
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
          {showDraftNotice && <DraftNotice onDiscard={onDiscardDraft} />}

          <div className="rounded-[1.75rem] border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center gap-4">
              <div className="rounded-2xl bg-white p-4 text-3xl shadow-sm">
                {getSaveMoneyTargetEmoji(target)}
              </div>

              <div>
                <p className="font-black text-slate-950">
                  {getSaveMoneyTargetTitle(target)}
                </p>

                <p className="tabular mt-1 text-sm text-slate-500">
                  {formatCurrency(currentAmount)} / {formatCurrency(targetAmount)} ·{' '}
                  {progress}&nbsp;%
                </p>
              </div>
            </div>

            <div className="mt-4 h-4 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="mt-3 text-sm font-bold text-emerald-700">
              Il reste {formatCurrency(remainingAmount)} à mettre de côté.
            </p>
          </div>

          <label>
            <span className="text-sm font-bold text-slate-700">
              Compte source
            </span>

            <select
              value={formValues.accountId}
              onChange={(event) => updateField('accountId', event.target.value)}
              className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:bg-white focus:shadow-md"
            >
              <option value="">Choisir un compte</option>

              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.emoji} {account.name} ·{' '}
                  {formatCurrency(account.balance)}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="text-sm font-bold text-slate-700">
              Montant à mettre de côté
            </span>

            <div className="mt-2 flex items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-4 transition focus-within:border-emerald-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-100">
              <input
                value={formValues.amount}
                onChange={(event) => updateField('amount', event.target.value)}
                placeholder="Ex : 50"
                inputMode="decimal"
                aria-label="Montant à mettre de côté en euros"
                className="h-12 w-full bg-transparent text-sm font-medium outline-none placeholder:text-slate-400"
              />

              <span className="font-black text-slate-500">€</span>
            </div>
          </label>

          <div className="flex flex-wrap gap-2">
            {[25, 50, 100].map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => updateField('amount', String(amount))}
                className="rounded-full bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
              >
                {formatCurrency(amount)}
              </button>
            ))}

            {remainingAmount > 0 && (
              <button
                type="button"
                onClick={() => updateField('amount', String(remainingAmount))}
                className="rounded-full bg-stone-100 px-4 py-2 text-sm font-black text-slate-600 transition hover:bg-stone-200"
              >
                Tout compléter
              </button>
            )}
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
              disabled={accounts.length === 0 || remainingAmount <= 0}
              className="rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Mettre de côté
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
