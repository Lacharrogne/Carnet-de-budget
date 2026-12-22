import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import DraftNotice from '../ui/DraftNotice'
import { AccountPills } from '../ui/ChoicePills'
import { AmountSlider } from '../ui/AmountSlider'
import { amountOf, formatMonths, monthsToCover } from '../../lib/amounts'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import type { Account } from '../../types/budget'
import type { Debt } from '../../types/debt'
import { formatCurrency } from '../../utils/formatCurrency'
import { type RepaymentFormValues } from './debtsHelpers'

export function RepaymentFormModal({
  isSaving,
  debt,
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
  debt: Debt
  accounts: Account[]
  formValues: RepaymentFormValues
  showDraftNotice: boolean
  onDiscardDraft: () => void
  formError: string
  onClose: () => void
  onChange: (values: RepaymentFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)
  const amount = amountOf(formValues.amount) ?? 0
  const monthsLeft = monthsToCover(
    Math.max(debt.remainingAmount - amount, 0),
    debt.monthlyPayment,
  )
  const selectedAccount = accounts.find((account) => {
    return account.id === formValues.accountId
  })

  function updateField<Field extends keyof RepaymentFormValues>(
    field: Field,
    value: RepaymentFormValues[Field],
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
        aria-labelledby="repayment-modal-title"
        tabIndex={-1}
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-stone-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Remboursement
              </p>

              <h2
                id="repayment-modal-title"
                className="mt-1 text-2xl font-black text-slate-950"
              >
                Rembourser {debt.title}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Le montant sera retiré du compte choisi, une transaction sera
                créée, puis la dette diminuera automatiquement.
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

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-2xl bg-rose-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-rose-400">
                Dette restante
              </p>

              <p className="tabular mt-2 text-xl font-black text-rose-950">
                {formatCurrency(debt.remainingAmount)}
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                Mensualité
              </p>

              <p className="tabular mt-2 text-xl font-black text-emerald-950">
                {formatCurrency(debt.monthlyPayment)}
              </p>
            </div>

            <div className="rounded-2xl bg-stone-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Après paiement
              </p>

              <p className="tabular mt-2 text-xl font-black text-slate-950">
                {formatCurrency(Math.max(debt.remainingAmount - amount, 0))}
              </p>
            </div>
          </div>

          <AccountPills
            label="Compte utilisé"
            accounts={accounts}
            value={formValues.accountId}
            onChange={(accountId) => updateField('accountId', accountId)}
          />

          <AmountSlider
            label="Montant remboursé"
            value={formValues.amount}
            onChange={(value) => updateField('amount', value)}
            max={debt.remainingAmount}
            capped
            marker={
              debt.monthlyPayment > 0
                ? { value: debt.monthlyPayment, label: 'Mensualité' }
                : null
            }
            hint={
              <>
                {selectedAccount && amount > 0 && (
                  <span className={selectedAccount.balance - amount < 0 ? 'text-rose-700' : undefined}>
                    Il restera {formatCurrency(selectedAccount.balance - amount)} sur {selectedAccount.name}.{' '}
                  </span>
                )}
                {monthsLeft !== null && monthsLeft > 0 && (
                  <span className="inline-block">
                    Encore {formatMonths(monthsLeft)} de mensualités ensuite.
                  </span>
                )}
              </>
            }
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                updateField(
                  'amount',
                  String(Math.min(debt.monthlyPayment, debt.remainingAmount)),
                )
              }
              className="rounded-full bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
            >
              Mensualité
            </button>

            <button
              type="button"
              onClick={() =>
                updateField('amount', String(debt.remainingAmount))
              }
              className="rounded-full bg-rose-50 px-4 py-2 text-sm font-black text-rose-700 transition hover:bg-rose-100"
            >
              Solder la dette
            </button>
          </div>

          {formError && (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
              {formError}
            </div>
          )}

          <div className="rounded-2xl bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-800">
            Pour annuler un remboursement, il suffira de supprimer la
            transaction liée dans la page Transactions : le solde du compte et
            la dette seront corrigés automatiquement.
          </div>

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
              {isSaving ? 'Enregistrement…' : 'Valider le remboursement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
