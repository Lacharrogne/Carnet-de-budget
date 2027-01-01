import { Pencil, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react'
import { getCategoryById } from '../../services/budgetStatsService'
import type { RecurringPayment, Transaction } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import { describeAmount, isMonthly } from '../../lib/recurringFrequency'
import { getNextPaymentLabel, getRhythmLabel } from './recurringHelpers'

export function RecurringPaymentCard({
  payment,
  transactions,
  accountName,
  onToggle,
  onEditRequest,
  onDeleteRequest,
}: {
  payment: RecurringPayment
  transactions: Transaction[]
  accountName: string
  onToggle: (paymentId: string) => void
  onEditRequest: (payment: RecurringPayment) => void
  onDeleteRequest: (payment: RecurringPayment) => void
}) {
  const category = getCategoryById(payment.category)
  const isIncome = payment.type === 'income'

  return (
    <article className="bg-white transition hover:-translate-y-0.5 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div className={`rounded-3xl border p-4 ${category.colorClass}`}>
            <span className="text-3xl">{category.emoji}</span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl text-slate-950">
                {payment.title}
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-xs font-black ${
                  isIncome
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {isIncome ? 'Revenu' : 'Charge'}
              </span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-black ${
                  payment.isActive
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-stone-100 text-slate-500'
                }`}
              >
                {payment.isActive ? 'Active' : 'Désactivée'}
              </span>
            </div>

            <p className="mt-1 text-sm text-slate-500">
              {category.name} · {accountName} · {getRhythmLabel(payment)}
            </p>
          </div>
        </div>

        <div className="text-left md:text-right">
          <p
            className={`tabular text-2xl font-black ${
              isIncome ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {isIncome ? '+' : '-'}
            {formatCurrency(payment.amount)}
          </p>

          {!isMonthly(payment) && (
            <p className="tabular mt-1 text-sm text-slate-600">{describeAmount(payment, formatCurrency)}</p>
          )}

          <p className="mt-1 text-sm font-bold text-slate-500">
            {payment.isActive
              ? getNextPaymentLabel(payment, transactions)
              : 'Non comptée'}
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Montant
          </p>

          <p className="tabular mt-2 text-xl font-black text-slate-950">
            {formatCurrency(payment.amount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Prochaine échéance
          </p>

          <p className="mt-2 text-xl font-black text-amber-700">
            {payment.isActive
              ? getNextPaymentLabel(payment, transactions)
              : 'Désactivée'}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Compte
          </p>

          <p className="mt-2 truncate text-xl font-black text-slate-950">
            {accountName}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={`Modifier ${payment.title}`}
          onClick={() => onEditRequest(payment)}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          <Pencil className="h-4 w-4" />
          Modifier
        </button>

        <button
          type="button"
          onClick={() => onToggle(payment.id)}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          {payment.isActive ? (
            <ToggleLeft className="h-4 w-4" />
          ) : (
            <ToggleRight className="h-4 w-4" />
          )}
          {payment.isActive ? 'Désactiver' : 'Réactiver'}
        </button>

        <button
          type="button"
          aria-label={`Supprimer ${payment.title}`}
          onClick={() => onDeleteRequest(payment)}
          className="pop-btn pop-btn-danger pop-btn-sm"
        >
          <Trash2 className="h-4 w-4" />
          Supprimer
        </button>
      </div>
    </article>
  )
}
