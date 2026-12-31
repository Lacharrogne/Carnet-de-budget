import type { ReleaseChoice, SavingKind } from '../lib/savings'
import { createContext } from 'react'

import type {
  Account,
  BudgetCategoryId,
  MonthlyBudget,
  RecurringPayment,
  SavingGoal,
  SinkingFund,
  Transaction,
} from '../types/budget'
import type { Debt } from '../types/debt'
import type { Investment } from '../types/investment'

export type BudgetContextValue = {
  /** Les données du carnet ouvert ne sont pas encore là. */
  isBudgetLoading: boolean
  /** Elles n'ont pas pu être lues : ne surtout pas montrer un carnet vide. */
  hasLoadFailed: boolean
  budgetError: string
  clearBudgetError: () => void

  /** Le réseau manque : l'écran montre la dernière copie du carnet. */
  isCopy: boolean
  /** Mouvements notés sans réseau, pas encore enregistrés sur le compte. */
  waitingIds: string[]
  waitingCount: number
  /** Parmi eux, ceux que le compte a refusés. */
  refusedIds: string[]

  accounts: Account[]
  transactions: Transaction[]
  monthlyBudgets: MonthlyBudget[]
  recurringPayments: RecurringPayment[]
  savingGoals: SavingGoal[]
  sinkingFunds: SinkingFund[]
  debts: Debt[]
  investments: Investment[]

  // Enregistrements : la promesse rend '' si c'est fait, sinon le message à afficher.
  addAccount: (account: Account) => Promise<string>
  updateAccount: (account: Account) => Promise<string>
  updateAccountBalance: (accountId: string, from: number, to: number) => Promise<string>
  deleteAccount: (accountId: string) => void
  setAccountClosed: (accountId: string, isClosed: boolean) => Promise<string>

  addTransaction: (transaction: Transaction) => Promise<string>
  updateTransaction: (transaction: Transaction) => Promise<string>
  deleteTransaction: (transactionId: string) => void

  addMonthlyBudget: (budget: MonthlyBudget) => Promise<string>
  updateMonthlyBudgetLimit: (
    categoryId: BudgetCategoryId,
    limit: number,
    monthKey?: string,
  ) => Promise<string>
  copyMonthlyBudgets: (monthKey: string, budgets: MonthlyBudget[]) => Promise<string>
  clearMonthlyBudgets: (monthKey: string) => Promise<string>
  deleteMonthlyBudget: (categoryId: BudgetCategoryId, monthKey: string) => Promise<string>

  addRecurringPayment: (payment: RecurringPayment) => Promise<string>
  updateRecurringPayment: (payment: RecurringPayment) => Promise<string>
  toggleRecurringPayment: (paymentId: string) => void
  deleteRecurringPayment: (paymentId: string) => void
  confirmRecurringPayment: (
    paymentId: string,
    dueDate: string,
    changes?: { amount?: number; date?: string },
  ) => Promise<string>
  skipRecurringPayment: (paymentId: string, dueDate: string) => Promise<string>

  addSavingGoal: (goal: SavingGoal) => Promise<string>
  updateSavingGoal: (goal: SavingGoal) => Promise<string>
  updateSavingGoalAmount: (goalId: string, amount: number) => void
  saveMoneyToGoalFromAccount: (
  goalId: string,
  accountId: string,
  amount: number,
) => Promise<string>
  /** Rend l'argent venu de vos comptes ; `isDeleted` supprime ensuite l'objectif ou le fonds. */
  releaseSavings: (
    kind: SavingKind,
    id: string,
    request: { amount: number; choice: ReleaseChoice; isDeleted: boolean },
  ) => Promise<string>

  addSinkingFund: (fund: SinkingFund) => Promise<string>
  updateSinkingFund: (fund: SinkingFund) => Promise<string>
  updateSinkingFundAmount: (fundId: string, amount: number) => void
  saveMoneyToSinkingFundFromAccount: (
  fundId: string,
  accountId: string,
  amount: number,
) => Promise<string>

  addDebt: (debt: Debt) => Promise<string>
  updateDebt: (debt: Debt) => Promise<string>
  updateDebtRemainingAmount: (debtId: string, amount: number) => void
  repayDebtFromAccount: (
    debtId: string,
    accountId: string,
    amount: number,
  ) => Promise<string>
  deleteDebt: (debtId: string) => void

  addInvestment: (investment: Investment) => Promise<string>
  updateInvestment: (investment: Investment) => Promise<string>
  updateInvestmentCurrentValue: (
    investmentId: string,
    currentValue: number,
  ) => void
  deleteInvestment: (investmentId: string) => void
}

export const BudgetContext = createContext<BudgetContextValue | null>(null)