import { createContext } from 'react'

export type SelectedMonthContextValue = {
  /** Mois choisi, au format AAAA-MM. À lire par `useSelectedMonth`, qui le borne. */
  chosenMonth: string
  setChosenMonth: (monthKey: string) => void
}

export const SelectedMonthContext =
  createContext<SelectedMonthContextValue | null>(null)
