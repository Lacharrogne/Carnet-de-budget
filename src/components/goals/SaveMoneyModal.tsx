import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import DraftNotice from '../ui/DraftNotice'
import { AccountPills } from '../ui/ChoicePills'
import { AmountSlider } from '../ui/AmountSlider'
import { availableOn, withinAccount } from '../../lib/accountFloor'
import { amountOf, amountText } from '../../lib/amounts'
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
  isSaving,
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
  isSaving: boolean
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
  const amount = amountOf(formValues.amount) ?? 0
  const selectedAccount = accounts.find((account) => account.id === formValues.accountId)
  // Un livret ou des espèces ne passent pas sous zéro : on propose au plus ce qu'il y a.
  const available = selectedAccount ? availableOn(selectedAccount) : null
  const maximum = available === null ? remainingAmount : Math.min(remainingAmount, available)
  const isShort = available !== null && available < remainingAmount
  const monthlyContribution = target.type === 'fund' ? target.fund.monthlyContribution : 0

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
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-lg"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                Mise de côté
              </p>

              <h2
                id="setaside-modal-title"
                className="mt-1 text-slate-950 text-2xl"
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

          <div className="rounded-3xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center gap-4">
              <div className="p-4 text-3xl rounded-2xl border border-stone-200 bg-stone-50">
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

            <div className="mt-4 h-4 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="mt-3 text-sm font-bold text-emerald-700">
              Il reste {formatCurrency(remainingAmount)} à mettre de côté.
            </p>
          </div>

          <AccountPills
            label="Compte source"
            accounts={accounts}
            value={formValues.accountId}
            onChange={(accountId) =>
              onChange({
                accountId,
                amount: withinAccount(accounts.find((account) => account.id === accountId), formValues.amount),
              })
            }
          />

          {selectedAccount && isShort && (
            <p className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold leading-6 text-slate-700">
              {maximum > 0
                ? `Il y a ${formatCurrency(maximum)} sur ${selectedAccount.name} : c’est le maximum, car ce compte ne peut pas passer sous zéro.`
                : `Il n’y a rien à prendre sur ${selectedAccount.name}. Choisissez un autre compte.`}
            </p>
          )}

          {maximum > 0 && (
            <div className="space-y-3">
              <AmountSlider
                label="Montant à mettre de côté"
                value={formValues.amount}
                onChange={(value) => updateField('amount', value)}
                max={maximum}
                capped
                restingValue={Math.min(50, maximum)}
                marker={
                  monthlyContribution > 0
                    ? { value: monthlyContribution, label: 'Mise de côté prévue chaque mois' }
                    : null
                }
                hint={
                  <>
                    {selectedAccount && amount > 0 && (
                      <span className={selectedAccount.balance - amount < 0 ? 'text-rose-700' : undefined}>
                        Il restera {formatCurrency(selectedAccount.balance - amount)} sur {selectedAccount.name}.{' '}
                      </span>
                    )}
                    {monthlyContribution > 0 && (
                      <span className="inline-block">
                        Repère jaune&nbsp;: {formatCurrency(monthlyContribution)} prévus par mois.
                      </span>
                    )}
                  </>
                }
              />

              <button
                type="button"
                onClick={() => updateField('amount', amountText(maximum))}
                className="pop-btn pop-btn-secondary pop-btn-sm"
              >
                {isShort ? `Mettre les ${formatCurrency(maximum)} disponibles` : 'Tout compléter'}
              </button>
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
              className="pop-btn pop-btn-secondary"
            >
              Annuler
            </button>

            <button
              type="submit"
              disabled={isSaving || accounts.length === 0 || maximum <= 0}
              className="pop-btn pop-btn-primary"
            >
              {isSaving ? 'Enregistrement…' : 'Mettre de côté'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
