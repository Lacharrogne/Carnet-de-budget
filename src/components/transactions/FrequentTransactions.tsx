import { getCategoryById } from '../../services/budgetStatsService'
import type { FrequentTransaction } from '../../lib/spendingHabits'
import { formatCurrency } from '../../utils/formatCurrency'

/** Mouvements qui reviennent souvent : un toucher remplit le formulaire, le montant reste modifiable. */
export function FrequentTransactions({
  items,
  selectedTitle,
  onPick,
}: {
  items: FrequentTransaction[]
  selectedTitle: string
  onPick: (item: FrequentTransaction) => void
}) {
  if (items.length === 0) return null

  return (
    <div role="group" aria-label="Mouvements habituels" className="rounded-2xl bg-emerald-50 p-4">
      <p className="text-sm font-bold text-slate-700">Vos habitudes</p>
      <p className="text-xs text-slate-500">Touchez pour remplir, puis corrigez le montant si besoin.</p>

      <div className="mt-3 flex flex-wrap gap-2">
        {items.map((item) => (
          <button
            key={`${item.type}-${item.title}`}
            type="button"
            aria-pressed={item.title === selectedTitle}
            onClick={() => onPick(item)}
            className={`flex min-h-10 max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold text-slate-900 transition ${
              item.title === selectedTitle ? 'bg-emerald-300 shadow-sm' : 'bg-white ring-1 ring-stone-300 hover:bg-emerald-100'
            }`}
          >
            <span aria-hidden="true">{getCategoryById(item.category).emoji}</span>
            <span className="min-w-0 truncate">{item.title}</span>
            <span className="tabular shrink-0 text-xs text-slate-600">
              {item.type === 'income' ? '+' : ''}
              {formatCurrency(item.amount)}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
