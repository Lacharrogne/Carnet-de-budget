import { Plus, X } from 'lucide-react'

import { budgetCategories } from '../../data/budgetCategories'
import { parseAmount } from '../../lib/amounts'
import { restAfterParts, type SplitPart } from '../../lib/splitMovement'
import type { BudgetCategoryId } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'

const choices = budgetCategories.filter((category) => !['transfer', 'salary'].includes(category.id))

/** Répartir une dépense entre plusieurs catégories (un ticket de supermarché). */
export function SplitFields({
  amount,
  category,
  parts,
  onChange,
}: {
  amount: string
  category: BudgetCategoryId
  parts: SplitPart[]
  onChange: (parts: SplitPart[]) => void
}) {
  const used = [category, ...parts.map((part) => part.category)]
  const free = choices.filter((item) => !used.includes(item.id))
  // Sur un ticket de supermarché, le reste est le plus souvent du shopping.
  const next = free.find((item) => item.id === 'shopping') ?? free[0]
  const add = next && (
    <button
      type="button"
      onClick={() => onChange([...parts, { id: crypto.randomUUID(), category: next.id, amount: '' }])}
      className="pop-btn pop-btn-secondary pop-btn-sm"
    >
      <Plus className="h-4 w-4" />
      {parts.length === 0 ? 'Répartir entre plusieurs catégories' : 'Ajouter une catégorie'}
    </button>
  )

  if (parts.length === 0) return add || null

  const main = budgetCategories.find((item) => item.id === category)
  const rest = restAfterParts(parseAmount(amount) || 0, parts)
  const change = (id: string, values: Partial<SplitPart>) =>
    onChange(parts.map((part) => (part.id === id ? { ...part, ...values } : part)))

  return (
    <fieldset className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
      <legend className="sr-only">Répartition du montant</legend>
      <p className="text-sm font-bold text-slate-700">Dont, dans une autre catégorie&nbsp;:</p>

      <div className="mt-3 space-y-3">
        {parts.map((part, index) => (
          <div key={part.id} className="grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_2.75rem]">
            <select
              aria-label={`Catégorie de la partie ${index + 1}`}
              value={part.category}
              onChange={(event) => change(part.id, { category: event.target.value as BudgetCategoryId })}
              className="pop-field col-span-2 sm:col-span-1"
            >
              {choices
                .filter((item) => item.id === part.category || !used.includes(item.id))
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.emoji} {item.name}
                  </option>
                ))}
            </select>
            <input
              aria-label={`Montant de la partie ${index + 1}`}
              value={part.amount}
              onChange={(event) => change(part.id, { amount: event.target.value })}
              placeholder="0,00"
              inputMode="decimal"
              className="pop-field text-right"
            />
            <button
              type="button"
              aria-label={`Retirer la partie ${index + 1}`}
              onClick={() => onChange(parts.filter((item) => item.id !== part.id))}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-600 ring-1 ring-stone-300 transition hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className={`text-sm font-bold ${rest > 0 ? 'text-slate-900' : 'text-rose-700'}`}>
          {rest > 0
            ? `Reste en ${main?.name ?? 'catégorie principale'}\u00a0: ${formatCurrency(rest)}`
            : 'Il ne reste rien pour la catégorie principale.'}
        </p>
        {add}
      </div>
    </fieldset>
  )
}
