import type { User } from '@supabase/supabase-js'
import type { Dispatch, SetStateAction } from 'react'
import type {
  Account,
  MonthlyBudget,
  RecurringPayment,
  SavingGoal,
  SinkingFund,
  Transaction,
} from '../../types/budget'
import type { SavedMovement } from '../../lib/movementSaver'
import type { Debt } from '../../types/debt'
import type { Investment } from '../../types/investment'

type SetList<T> = Dispatch<SetStateAction<T[]>>

/** Ce que `BudgetProvider` prête aux actions rangées dans ce dossier. */
export type BudgetActionTools = {
  user: User | null
  /** Propriétaire du carnet ouvert : celui d'un proche dans un budget à deux. */
  budgetOwnerId: string

  accounts: Account[]
  transactions: Transaction[]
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
  /** Affiche les montants que la base vient d'enregistrer. */
  showSavedAmounts: (saved: Pick<SavedMovement, 'accounts' | 'debts' | 'goals' | 'funds'>) => void
  /** Relit le carnet, sans écran de chargement. */
  reload: () => Promise<boolean>
  /** Mouvement lié à une dette ou une épargne ; `failure` ouvre le message d'échec. */
  createLinkedMovement: (transaction: Transaction, failure: string) => Promise<string>
}
