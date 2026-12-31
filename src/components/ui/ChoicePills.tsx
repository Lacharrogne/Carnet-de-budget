import { budgetCategories } from '../../data/budgetCategories'
import { sortAccounts } from '../../lib/accountChoice'
import type { Account, BudgetCategory, BudgetCategoryId } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'

type Choice = { id: string; emoji: string; name: string; detail?: string }

/** Choix d'une valeur en la touchant : tout est visible, sans menu à dérouler. */
export function ChoicePills({
  label,
  choices,
  value,
  onChange,
}: {
  label: string
  choices: Choice[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="text-sm font-bold text-slate-700">{label}</p>

      <div className="mt-2 flex flex-wrap gap-2">
        {choices.map((choice) => {
          const isChosen = choice.id === value
          return (
            <button
              key={choice.id}
              type="button"
              aria-pressed={isChosen}
              onClick={() => onChange(choice.id)}
              className={`flex min-h-10 max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-left text-sm font-bold text-slate-900 transition ${
                isChosen ? 'bg-emerald-300 shadow-sm' : 'bg-white ring-1 ring-stone-300 hover:bg-stone-50'
              }`}
            >
              <span aria-hidden="true">{choice.emoji}</span>
              <span className="min-w-0 truncate">{choice.name}</span>
              {choice.detail && (
                <span className={`tabular shrink-0 text-xs ${isChosen ? 'text-slate-800' : 'text-slate-500'}`}>
                  {choice.detail}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const pickableCategories = budgetCategories.filter((category) => category.id !== 'transfer')

export function CategoryPills({
  value,
  onChange,
  categories = pickableCategories,
}: {
  value: BudgetCategoryId
  onChange: (id: BudgetCategoryId) => void
  categories?: BudgetCategory[]
}) {
  return (
    <ChoicePills
      label="Catégorie"
      choices={categories}
      value={value}
      onChange={(id) => onChange(id as BudgetCategoryId)}
    />
  )
}

export function AccountPills({
  label,
  accounts,
  value,
  onChange,
}: {
  label: string
  accounts: Account[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <ChoicePills
      label={label}
      choices={sortAccounts(accounts).map((account) => ({
        id: account.id,
        emoji: account.emoji,
        name: account.name,
        detail: formatCurrency(account.balance),
      }))}
      value={value}
      onChange={onChange}
    />
  )
}
