import { useContext } from 'react'

import { getMonthView } from '../lib/monthView'
import {
  getAdjacentMonthKey,
  getCurrentMonthKey,
  getMonthLabel,
} from '../services/budgetStatsService'
import { SelectedMonthContext } from './SelectedMonthContextDefinition'

/** `canPrepare` : la page sait aussi afficher le mois suivant (budgets). */
export function useSelectedMonth({ canPrepare = false }: { canPrepare?: boolean } = {}) {
  const context = useContext(SelectedMonthContext)

  if (!context) {
    throw new Error(
      'useSelectedMonth doit être utilisé dans un SelectedMonthProvider.',
    )
  }

  const { chosenMonth, setChosenMonth } = context
  const currentMonthKey = getCurrentMonthKey()
  const view = getMonthView(chosenMonth, currentMonthKey, canPrepare)

  return {
    ...view,
    currentMonthKey,
    /** Libellé lisible (ex. « juin 2026 »). */
    monthLabel: getMonthLabel(view.monthKey),
    goToPreviousMonth: () => setChosenMonth(getAdjacentMonthKey(view.monthKey, -1)),
    goToNextMonth: () => {
      if (view.canGoNext) setChosenMonth(getAdjacentMonthKey(view.monthKey, 1))
    },
    goToCurrentMonth: () => setChosenMonth(currentMonthKey),
  }
}
