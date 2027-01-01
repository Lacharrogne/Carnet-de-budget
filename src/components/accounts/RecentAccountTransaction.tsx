import { isExpenseRefund, isSetAside } from '../../lib/spending'
import type { Transaction } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import { getTransactionAccountLabel } from './accountsHelpers'
import { getTransactionCategory } from '../transactions/transactionsHelpers'

export function RecentAccountTransaction({
  transaction,
  sourceAccountName,
  destinationAccountName,
}: {
  transaction: Transaction
  sourceAccountName: string
  destinationAccountName?: string
}) {
  const category = getTransactionCategory(transaction.category)
  const isIncome = transaction.type === 'income'
  const isExpense = transaction.type === 'expense'
  const isTransfer = transaction.type === 'transfer'

  const isSaved = isSetAside(transaction)

  const accountLabel = getTransactionAccountLabel({
    transaction,
    sourceAccountName,
    destinationAccountName,
  })

  const amountLabel = isTransfer
    ? `↔ ${formatCurrency(transaction.amount)}`
    : `${isIncome ? '+' : '-'}${formatCurrency(transaction.amount)}`

  return (
    <article className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`rounded-2xl border p-3 ${
              isSaved
                ? 'border-violet-100 bg-violet-50'
                : isIncome
                ? 'border-emerald-100 bg-emerald-50'
                : isExpense
                  ? 'border-rose-100 bg-rose-50'
                  : 'border-blue-100 bg-blue-50'
            }`}
          >
            <span className="text-xl">{category.emoji}</span>
          </div>

          <div className="min-w-0">
            <p className="truncate font-black text-slate-950">
              {transaction.title}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {accountLabel} · {category.name}
                {isExpenseRefund(transaction) && ' · Remboursement'}
            </p>
          </div>
        </div>

        <p
          className={`font-black ${
            isSaved
              ? 'text-violet-700'
              : isIncome
              ? 'text-emerald-700'
              : isExpense
                ? 'text-rose-700'
                : 'text-blue-700'
          }`}
        >
          {amountLabel}
        </p>
      </div>
    </article>
  )
}
