import { type SpendingAverage } from '../../lib/spendingHabits'
import { budgetCategories } from '../../data/budgetCategories'
import type { BudgetCategoryId,MonthlyBudget } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'

export type BudgetFilter = 'all' | 'safe' | 'warning' | 'danger'

export type BudgetFormValues = {
  category: BudgetCategoryId
  limit: string
}

// Un budget limite des dépenses : ni virements, ni revenus.
export const budgetCategoryOptions = budgetCategories.filter((category) => {
  return category.id !== 'transfer' && category.id !== 'salary'
})

export const defaultBudgetFormValues: BudgetFormValues = {
  category: budgetCategoryOptions[0].id,
  limit: '',
}

export function parseBudgetAmount(value: string) {
  const normalizedValue = value.trim().replace(',', '.')

  if (!normalizedValue) {
    return 0
  }

  return Number(normalizedValue)
}

export function getAvailableBudgetCategories(
  monthlyBudgets: MonthlyBudget[],
  monthKey: string,
) {
  return budgetCategoryOptions.filter((category) => {
    return !monthlyBudgets.some((budget) => {
      return budget.month === monthKey && budget.category === category.id
    })
  })
}

export function getFirstCategoryWithoutBudget(
  monthlyBudgets: MonthlyBudget[],
  monthKey: string,
) {
  return (
    getAvailableBudgetCategories(monthlyBudgets, monthKey)[0] ??
    budgetCategoryOptions[0]
  )
}

export function hasBudgetForCategory({
  monthlyBudgets,
  monthKey,
  categoryId,
}: {
  monthlyBudgets: MonthlyBudget[]
  monthKey: string
  categoryId: BudgetCategoryId
}) {
  return monthlyBudgets.some((budget) => {
    return budget.month === monthKey && budget.category === categoryId
  })
}

export function getBudgetStatusLabel(status: string) {
  if (status === 'danger') {
    return 'Dépassé'
  }

  if (status === 'warning') {
    return 'Attention'
  }

  return 'Maîtrisé'
}

export function getBudgetStatusClasses(status: string) {
  if (status === 'danger') {
    return {
      badge: 'border-rose-200 bg-rose-50 text-rose-700',
      bar: 'bg-rose-500',
      remaining: 'text-rose-700',
    }
  }

  if (status === 'warning') {
    return {
      badge: 'border-amber-200 bg-amber-50 text-amber-700',
      bar: 'bg-amber-400',
      remaining: 'text-amber-700',
    }
  }

  return {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    bar: 'bg-emerald-500',
    remaining: 'text-emerald-700',
  }
}

export function averageMarker(average: SpendingAverage | null) {
  return average ? { value: average.amount, label: 'Dépense moyenne' } : null
}

export function describeSavingBudget(remaining: number) {
  if (remaining > 0) return `Il vous reste ${formatCurrency(remaining)} à mettre de côté pour atteindre ce montant.`
  if (remaining === 0) return 'Vous avez mis de côté tout ce que vous aviez prévu.'
  return `Vous avez mis de côté ${formatCurrency(-remaining)} de plus que prévu.`
}

export function averageHint(average: SpendingAverage | null, isSetAside = false) {
  if (!average) return undefined
  const period = average.months > 1 ? `les ${average.months} derniers mois suivis` : 'le dernier mois suivi'
  return `Repère jaune : ${formatCurrency(average.amount)} ${isSetAside ? 'mis de côté' : 'dépensés'} en moyenne sur ${period}.`
}
