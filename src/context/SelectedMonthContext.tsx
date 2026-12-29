import { useMemo, useState, type ReactNode } from 'react'

import { getCurrentMonthKey } from '../services/budgetStatsService'
import { SelectedMonthContext } from './SelectedMonthContextDefinition'

export function SelectedMonthProvider({ children }: { children: ReactNode }) {
  const [chosenMonth, setChosenMonth] = useState(() => getCurrentMonthKey())
  const value = useMemo(() => ({ chosenMonth, setChosenMonth }), [chosenMonth])

  return (
    <SelectedMonthContext.Provider value={value}>
      {children}
    </SelectedMonthContext.Provider>
  )
}
