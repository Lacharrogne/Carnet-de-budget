import { sumSpent } from '../lib/spending'
import { budgetCategories } from '../data/budgetCategories'
import type {
  BudgetCategory,
  BudgetCategoryId,
  MonthlyBudget,
  Transaction,
} from '../types/budget'

export type BudgetUsage = {
  category: BudgetCategory
  spent: number
  limit: number
  remaining: number
  percentage: number
  status: 'safe' | 'warning' | 'danger'
}

export function getCurrentMonthKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')

  return `${year}-${month}`
}

export function getMonthLabel(monthKey: string) {
  const [year, month] = monthKey.split('-').map(Number)

  return new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, 1))
}

/** Renvoie la clé du mois décalé de `delta` mois (ex: -1 = mois précédent). */
export function getAdjacentMonthKey(monthKey: string, delta: number) {
  const [year, month] = monthKey.split('-').map(Number)

  return getCurrentMonthKey(new Date(year, month - 1 + delta, 1))
}

export function getCategoryById(categoryId: BudgetCategoryId) {
  return (
    budgetCategories.find((category) => category.id === categoryId) ??
    budgetCategories.find((category) => category.id === 'other')!
  )
}

export function getTransactionsForMonth(
  transactions: Transaction[],
  monthKey = getCurrentMonthKey(),
) {
  return transactions.filter((transaction) => transaction.date.startsWith(monthKey))
}

export function getBudgetUsages(
  transactions: Transaction[],
  budgets: MonthlyBudget[],
  monthKey = getCurrentMonthKey(),
): BudgetUsage[] {
  const monthTransactions = getTransactionsForMonth(transactions, monthKey)

  return budgets
    .filter((budget) => budget.month === monthKey)
    .map((budget) => {
      const spent = sumSpent(
        monthTransactions.filter((transaction) => transaction.category === budget.category),
      )

      const percentage =
        budget.limit > 0 ? Math.max(0, Math.round((spent / budget.limit) * 100)) : 0

      let status: BudgetUsage['status'] = 'safe'

      // Dépensé pile la limite : le budget est tenu, pas dépassé.
      if (Math.round(spent * 100) > Math.round(budget.limit * 100)) {
        status = 'danger'
      } else if (percentage >= 75) {
        status = 'warning'
      }

      return {
        category: getCategoryById(budget.category),
        spent,
        limit: budget.limit,
        remaining: budget.limit - spent,
        percentage,
        status,
      }
    })
    .sort((a, b) => b.percentage - a.percentage)
}
