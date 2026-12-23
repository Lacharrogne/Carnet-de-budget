import type { User } from '@supabase/supabase-js'
import type { Dispatch, SetStateAction } from 'react'
import type {
  BalanceUpdate,
  DebtRemainingUpdate,
  SavingGoalAmountUpdate,
  SinkingFundAmountUpdate,
} from '../../lib/transactionEffects'
import type {
  Account,
  MonthlyBudget,
  RecurringPayment,
  SavingGoal,
  SinkingFund,
  Transaction,
} from '../../types/budget'
import type { Debt } from '../../types/debt'
import type { Investment } from '../../types/investment'

type SetList<T> = Dispatch<SetStateAction<T[]>>

/** Ce que `BudgetProvider` prête aux actions rangées dans ce dossier. */
export type BudgetActionTools = {
  user: User | null
  /** Propriétaire du carnet ouvert : celui d'un proche dans un budget à deux. */
  budgetOwnerId: string

  accounts: Account[]
  recurringPayments: RecurringPayment[]
  savingGoals: SavingGoal[]
  sinkingFunds: SinkingFund[]
  debts: Debt[]
  investments: Investment[]

  setTransactions: SetList<Transaction>
  setMonthlyBudgets: SetList<MonthlyBudget>
  setRecurringPayments: SetList<RecurringPayment>
  setSavingGoals: SetList<SavingGoal>
  setSinkingFunds: SetList<SinkingFund>
  setDebts: SetList<Debt>
  setInvestments: SetList<Investment>

  setBudgetError: (message: string) => void
  /** Affiche le problème et le rend au formulaire. */
  fail: (message: string) => string

  /** Note un mouvement, tout de suite ou dès que le réseau revient. */
  addMovement: (transaction: Transaction) => Promise<string>
  /** À n'appeler qu'une fois tout enregistré. */
  applyBalanceUpdates: (updates: BalanceUpdate[]) => void
  saveAccountBalanceUpdates: (updates: BalanceUpdate[]) => Promise<void>
  saveDebtRemainingUpdates: (updates: DebtRemainingUpdate[]) => Promise<void>
  saveSavingGoalAmountUpdates: (updates: SavingGoalAmountUpdate[]) => Promise<void>
  saveSinkingFundAmountUpdates: (updates: SinkingFundAmountUpdate[]) => Promise<void>
}
