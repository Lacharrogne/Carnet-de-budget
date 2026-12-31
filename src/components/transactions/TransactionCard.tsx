import { canBeRefunded, isRefund, isSavingReturn } from '../../lib/spending'
import { Pencil, Trash2, Undo2 } from 'lucide-react'
import type { Transaction } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  getTransactionCategory,
  getTransactionTypeLabel,
  getTransactionDateLabel,
} from './transactionsHelpers'

export function TransactionCard({
  transaction,
  accountName,
  toAccountName,
  waiting,
  onEditRequest,
  onRefundRequest,
  onDeleteRequest,
}: {
  transaction: Transaction
  accountName: string
  toAccountName?: string
  /** Noté sans réseau : pas encore sur le compte. */
  waiting?: 'waiting' | 'refused'
  onEditRequest: (transaction: Transaction) => void
  /** Noter l'argent rendu sur cette dépense. */
  onRefundRequest: (transaction: Transaction) => void
  onDeleteRequest: (transaction: Transaction) => void
}) {
  const category = getTransactionCategory(transaction.category)
  const isIncome = transaction.type === 'income'
  const isExpense = transaction.type === 'expense'
  const isTransfer = transaction.type === 'transfer'

  const accountLabel = isTransfer
    ? `${accountName} → ${toAccountName ?? 'Compte inconnu'}`
    : accountName

  const amountLabel = isTransfer
    ? `↔ ${formatCurrency(transaction.amount)}`
    : `${isIncome ? '+' : '-'}${formatCurrency(transaction.amount)}`

  const hasLinkedDebt = Boolean(transaction.linkedDebtId)
  const hasLinkedSavingGoal = Boolean(transaction.linkedSavingGoalId)
  const hasLinkedSinkingFund = Boolean(transaction.linkedSinkingFundId)

  return (
    <article className="bg-white transition hover:-translate-y-0.5 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className={`rounded-2xl border p-4 ${category.colorClass}`}>
            <span className="text-2xl">{category.emoji}</span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base text-slate-950">
                {transaction.title}
              </h2>

              {waiting && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-slate-950">
                  {waiting === 'refused' ? 'Refusé' : 'À envoyer'}
                </span>
              )}

              {transaction.isRecurring && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                  Récurrent
                </span>
              )}

              {isTransfer && (
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                  Virement interne
                </span>
              )}

              {hasLinkedDebt && (
                <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">
                  Dette liée
                </span>
              )}

              {hasLinkedSavingGoal && (
                <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">
                  Objectif lié
                </span>
              )}

              {hasLinkedSinkingFund && (
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                  Fonds lié
                </span>
              )}

              {transaction.savingRef && (
                <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">
                  Épargne supprimée
                </span>
              )}
            </div>

            <p className="mt-1 text-sm text-slate-500">
              {category.name} · {accountLabel} ·{' '}
              {getTransactionDateLabel(transaction.date)}
            </p>

            {transaction.note && (
              <p className="mt-2 text-sm text-slate-600">{transaction.note}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 md:justify-end">
          <div className="text-left md:text-right">
            <p
              className={`text-lg font-black ${
                isIncome
                  ? 'text-emerald-700'
                  : isExpense
                    ? 'text-rose-700'
                    : 'text-blue-700'
              }`}
            >
              {amountLabel}
            </p>

            <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {isSavingReturn(transaction) ? 'Retour d’épargne' : isRefund(transaction) ? 'Remboursement' : getTransactionTypeLabel(transaction.type)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canBeRefunded(transaction) && !hasLinkedDebt && !hasLinkedSavingGoal && !hasLinkedSinkingFund && !transaction.savingRef && (
              <button
                type="button"
                onClick={() => onRefundRequest(transaction)}
                className="rounded-full bg-emerald-50 p-3 text-emerald-700 transition hover:bg-emerald-100"
                aria-label={`Noter un remboursement de ${transaction.title}`}
                title="Noter un remboursement"
              >
                <Undo2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onEditRequest(transaction)}
              className="rounded-full bg-stone-100 p-3 text-slate-600 transition hover:bg-stone-200 hover:text-slate-950"
              aria-label="Modifier cette transaction"
            >
              <Pencil className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onDeleteRequest(transaction)}
              className="rounded-full bg-rose-50 p-3 text-rose-700 transition hover:bg-rose-100"
              aria-label="Supprimer cette transaction"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
