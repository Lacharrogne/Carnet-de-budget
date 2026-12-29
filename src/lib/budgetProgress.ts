import { formatCurrency } from '../utils/formatCurrency'

export type BudgetStatus = 'safe' | 'warning' | 'danger'

export type BudgetProgress = {
  /** Part du budget utilisée, pour la largeur de la barre et le tri. Peut passer 100. */
  percentage: number
  /** Ce qu'on écrit : « 75 % », ou « 60,00 € de trop » quand la limite est à 0 €. */
  label: string
  /** Dépensé pile la limite : le budget est tenu, pas dépassé. */
  status: BudgetStatus
  /** Négatif si le budget est dépassé. */
  remaining: number
}

/**
 * Où en est un budget, ou un ensemble de budgets. Une limite à 0 € veut dire
 * « rien ce mois-ci » : la première dépense la dépasse, et aucun pourcentage
 * n'a alors de sens.
 */
export function getBudgetProgress(spent: number, limit: number): BudgetProgress {
  // Au centime : 0,1 + 0,2 ne doit pas dépasser une limite de 0,30 €.
  const cents = Math.round(limit * 100) - Math.round(spent * 100)
  const isOver = cents < 0
  const remaining = cents / 100

  if (limit <= 0) {
    return {
      percentage: isOver ? 100 : 0,
      label: isOver ? `${formatCurrency(-remaining)} de trop` : '0\u00a0%',
      status: isOver ? 'danger' : 'safe',
      remaining,
    }
  }

  const percentage = Math.max(0, Math.round((spent / limit) * 100))
  return {
    percentage,
    label: `${percentage}\u00a0%`,
    status: isOver ? 'danger' : percentage >= 75 ? 'warning' : 'safe',
    remaining,
  }
}
