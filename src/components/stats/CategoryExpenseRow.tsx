import { getCategoryById } from '../../services/budgetStatsService'
import type { Transaction } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import { getPercentage, getBarWidth } from './statsHelpers'

export function CategoryExpenseRow({
  categoryId,
  spent,
  totalExpenses,
}: {
  categoryId: Transaction['category']
  spent: number
  totalExpenses: number
}) {
  const category = getCategoryById(categoryId)
  const percentage = getPercentage(spent, totalExpenses)

  return (
    <article className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`rounded-2xl border p-3 ${category.colorClass}`}>
            <span className="text-xl">{category.emoji}</span>
          </div>

          <div className="min-w-0">
            <p className="truncate font-black text-slate-950">
              {category.name}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {percentage}&nbsp;% des dépenses du mois
            </p>
          </div>
        </div>

        <p className="tabular font-black text-rose-700">{formatCurrency(spent)}</p>
      </div>

      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-rose-500"
          style={{ width: `${getBarWidth(spent, totalExpenses)}%` }}
        />
      </div>
    </article>
  )
}
