import { sumIncome } from './spending'
import { fallsInMonth } from './recurringFrequency'
import type { MonthlyBudget, RecurringPayment, Transaction } from '../types/budget'

/**
 * Méthode des enveloppes : chaque euro gagné reçoit un rôle.
 *
 * « À répartir » = revenus du mois − total des enveloppes (budgets) du mois.
 * Calcul pur, sans effet : testable, et sans aucun nouveau champ en base.
 */

export type ToAssign = {
  /** Revenus retenus pour le calcul. */
  income: number
  /** `received` : revenus encaissés ce mois-ci ; `expected` : revenus récurrents prévus, quand ils dépassent ce qui est déjà encaissé ; `none` : aucun revenu connu. */
  source: 'received' | 'expected' | 'none'
  assigned: number
  /** Positif : reste à répartir ; négatif : enveloppes au-delà des revenus. */
  toAssign: number
}

const round = (value: number) => Math.round(value * 100) / 100

export function getToAssign(
  transactions: Transaction[],
  recurringPayments: RecurringPayment[],
  monthlyBudgets: MonthlyBudget[],
  monthKey: string,
): ToAssign {
  const received = sumIncome(transactions.filter((transaction) => transaction.date.startsWith(monthKey)))

  const expected = recurringPayments
    .filter((payment) => payment.isActive && payment.type === 'income' && fallsInMonth(payment, monthKey))
    .reduce((total, payment) => total + Math.abs(payment.amount), 0)

  const assigned = monthlyBudgets
    .filter((budget) => budget.month === monthKey)
    .reduce((total, budget) => total + Math.max(0, budget.limit), 0)

  // On retient le plus grand des deux : en début de mois, une petite rentrée
  // d'argent ne doit pas masquer le salaire attendu.
  const source = received <= 0 && expected <= 0 ? 'none' : received >= expected ? 'received' : 'expected'
  const income = Math.max(received, expected)

  return {
    income: round(income),
    source,
    assigned: round(assigned),
    toAssign: round(income - assigned),
  }
}

export function getPreviousMonthKey(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, month - 2, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Enveloppes du mois précédent absentes ce mois-ci, prêtes à être recréées. */
export function getBudgetsToCopy(monthlyBudgets: MonthlyBudget[], monthKey: string): MonthlyBudget[] {
  const previousKey = getPreviousMonthKey(monthKey)
  const existing = new Set(
    monthlyBudgets.filter((budget) => budget.month === monthKey).map((budget) => budget.category),
  )
  return monthlyBudgets
    .filter((budget) => budget.month === previousKey && !existing.has(budget.category) && budget.limit > 0)
    .map((budget) => ({
      id: `${monthKey}-${budget.category}`,
      category: budget.category,
      limit: budget.limit,
      month: monthKey,
    }))
}
