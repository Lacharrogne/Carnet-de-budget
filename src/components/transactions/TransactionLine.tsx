import { getCategoryById } from '../../services/budgetStatsService'
import { isExpenseRefund, isSetAside } from '../../lib/spending'
import type { Transaction } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import { getTransactionDateLabel } from '../stats/statsHelpers'

export function TransactionLine({ transaction }: { transaction: Transaction }) {
  const category = getCategoryById(transaction.category)
  const isIncome = transaction.type === 'income'
  const isTransfer = transaction.type === 'transfer'

  const isSaved = isSetAside(transaction)

  const amountLabel = isTransfer
    ? `↔ ${formatCurrency(transaction.amount)}`
    : `${isIncome ? '+' : '-'}${formatCurrency(transaction.amount)}`

  const amountColor = isTransfer
    ? 'text-blue-700'
    : isSaved
      ? 'text-violet-700'
      : isIncome
        ? 'text-emerald-700'
        : 'text-rose-700'

  const cardColor = isTransfer
    ? 'border-blue-100 bg-blue-50'
    : isSaved
      ? 'border-violet-100 bg-violet-50'
      : isIncome
        ? 'border-emerald-100 bg-emerald-50'
        : 'border-rose-100 bg-rose-50'

  return (
    <article className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`rounded-2xl border p-3 ${cardColor}`}>
            <span className="text-xl">{isTransfer ? '↔️' : category.emoji}</span>
          </div>

          <div className="min-w-0">
            <p className="truncate font-black text-slate-950">
              {transaction.title}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {isTransfer ? 'Virement' : category.name} ·{' '}
              {isExpenseRefund(transaction) && 'Remboursement · '}
              {getTransactionDateLabel(transaction.date)}
            </p>
          </div>
        </div>

        <p className={`tabular font-black ${amountColor}`}>{amountLabel}</p>
      </div>
    </article>
  )
}
