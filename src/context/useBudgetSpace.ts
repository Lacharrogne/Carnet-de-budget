import { useContext } from 'react'

import {
  BudgetSpaceContext,
  type BudgetSpaceValue,
} from './BudgetSpaceContextDefinition'

export function useBudgetSpace(): BudgetSpaceValue {
  const context = useContext(BudgetSpaceContext)

  if (!context) {
    throw new Error(
      'useBudgetSpace doit être utilisé dans un BudgetSpaceProvider.',
    )
  }

  return context
}
