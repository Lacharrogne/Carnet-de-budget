import { sumSpent } from '../lib/spending'
import { getBudgetProgress, type BudgetProgress } from '../lib/budgetProgress'
import { budgetCategories } from '../data/budgetCategories'
import type {
  BudgetCategory,
  BudgetCategoryId,
  MonthlyBudget,
  Transaction,
} from '../types/budget'

export type BudgetUsage = BudgetProgress & {
  category: BudgetCategory
  spent: number
  limit: number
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

      return {
        category: getCategoryById(budget.category),
        spent,
        limit: budget.limit,
        ...getBudgetProgress(spent, budget.limit),
      }
    })
    .sort((a, b) => b.percentage - a.percentage)
}
