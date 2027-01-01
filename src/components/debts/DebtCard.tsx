import { Pencil, Trash2 } from 'lucide-react'
import type { Debt } from '../../types/debt'
import { formatCurrency } from '../../utils/formatCurrency'
import { getDebtSchedule } from '../../lib/debtSchedule'
import { formatMonths } from '../../lib/amounts'
import { getDebtProgress } from './debtsHelpers'

export function DebtCard({
  debt,
  canRepay,
  onRepayRequest,
  onEditRequest,
  onDeleteRequest,
}: {
  debt: Debt
  canRepay: boolean
  onRepayRequest: (debt: Debt, amount?: number) => void
  onEditRequest: (debt: Debt) => void
  onDeleteRequest: (debt: Debt) => void
}) {
  const progress = getDebtProgress(debt)
  const paidAmount = debt.totalAmount - debt.remainingAmount
  const schedule = getDebtSchedule(debt.remainingAmount, debt.monthlyPayment, debt.interestRate)
  const isPaid = debt.remainingAmount <= 0
  const monthlyRepaymentAmount = Math.min(
    debt.monthlyPayment,
    debt.remainingAmount,
  )

  return (
    <article className="bg-white transition hover:-translate-y-0.5 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div
            className={`rounded-3xl border p-4 text-3xl ${
              isPaid
                ? 'border-emerald-100 bg-emerald-50'
                : 'border-rose-100 bg-rose-50'
            }`}
          >
            {debt.emoji}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl text-slate-950">
                {debt.title}
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-xs font-black ${
                  isPaid
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {isPaid ? 'Remboursée' : `${progress}\u00a0% remboursé`}
              </span>
            </div>

            <p className="mt-1 text-sm text-slate-500">
              {debt.monthlyPayment > 0 ? (
                <>
                  Mensualité&nbsp;:{' '}
                  <span className="tabular font-bold text-slate-700">
                    {formatCurrency(debt.monthlyPayment)}
                  </span>
                </>
              ) : (
                'Sans mensualité'
              )}
              {debt.interestRate > 0 && (
                <>
                  {' '}
                  · Taux&nbsp;:{' '}
                  <span className="font-bold text-slate-700">
                    {debt.interestRate.toLocaleString('fr-FR')}&nbsp;%
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <p className="tabular text-2xl font-black text-rose-700">
          {formatCurrency(debt.remainingAmount)}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Total
          </p>

          <p className="tabular mt-2 font-black text-slate-950">
            {formatCurrency(debt.totalAmount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Payé
          </p>

          <p className="tabular mt-2 font-black text-emerald-700">
            {formatCurrency(paidAmount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Restant
          </p>

          <p className="tabular mt-2 font-black text-rose-700">
            {formatCurrency(debt.remainingAmount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Fin estimée
          </p>

          <p className="mt-2 font-black text-amber-700">
            {isPaid ? 'Terminée' : !schedule ? '—' : schedule.months === null ? 'Aucune à ce rythme' : formatMonths(schedule.months)}
          </p>

          {schedule && (schedule.months === null || schedule.interest > 0) && (
            <p className="mt-1 text-xs font-bold text-slate-500">
              {schedule.months === null
                ? 'La mensualité ne couvre pas les intérêts.'
                : `dont ${formatCurrency(schedule.interest)} d’intérêts`}
            </p>
          )}
        </div>
      </div>

      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-bold text-slate-700">
            Progression du remboursement
          </p>

          <p className="text-sm font-black text-slate-500">{progress}&nbsp;%</p>
        </div>

        <div className="h-4 overflow-hidden rounded-full bg-stone-100">
          <div
            className={`h-full rounded-full ${
              isPaid ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={`Modifier ${debt.title}`}
          onClick={() => onEditRequest(debt)}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          <Pencil className="h-4 w-4" />
          Modifier
        </button>

        <button
          type="button"
          disabled={isPaid || !canRepay}
          onClick={() => onRepayRequest(debt)}
          className={`rounded-full px-4 py-2 text-sm font-black transition ${
            isPaid || !canRepay
              ? 'cursor-not-allowed bg-stone-100 text-slate-300'
              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
          }`}
        >
          Rembourser
        </button>

        {debt.monthlyPayment > 0 && (
          <button
            type="button"
            disabled={isPaid || !canRepay}
            onClick={() => onRepayRequest(debt, monthlyRepaymentAmount)}
            className={`rounded-full px-4 py-2 text-sm font-black transition ${
              isPaid || !canRepay
                ? 'cursor-not-allowed bg-stone-100 text-slate-300'
                : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
            }`}
          >
            Payer la mensualité
          </button>
        )}

        <button
          type="button"
          aria-label={`Supprimer ${debt.title}`}
          onClick={() => onDeleteRequest(debt)}
          className="pop-btn pop-btn-danger pop-btn-sm"
        >
          <Trash2 className="h-4 w-4" />
          Supprimer
        </button>
      </div>
    </article>
  )
}
