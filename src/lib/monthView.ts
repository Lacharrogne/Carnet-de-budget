import { getAdjacentMonthKey } from '../services/budgetStatsService'

export type MonthView = {
  monthKey: string
  isCurrentMonth: boolean
  isNextMonth: boolean
  canGoNext: boolean
}

/**
 * Mois à afficher, d'après le mois choisi. Le mois suivant n'existe que pour
 * les pages qui le préparent (`canPrepare`, les budgets) : ailleurs, on
 * revient au mois en cours.
 */
export function getMonthView(chosen: string, current: string, canPrepare = false): MonthView {
  const last = canPrepare ? getAdjacentMonthKey(current, 1) : current
  const monthKey = chosen > last ? last : chosen
  return {
    monthKey,
    isCurrentMonth: monthKey === current,
    isNextMonth: monthKey > current,
    canGoNext: monthKey < last,
  }
}
