export type TransactionType = 'income' | 'expense' | 'transfer'

export type BudgetCategoryId =
  | 'salary'
  | 'groceries'
  | 'housing'
  | 'transport'
  | 'leisure'
  | 'health'
  | 'subscriptions'
  | 'restaurant'
  | 'shopping'
  | 'savings'
  | 'debt'
  | 'investment'
  | 'transfer'
  | 'other'

export type AccountType = 'current' | 'savings' | 'cash' | 'investment'

export type Account = {
  id: string
  name: string
  type: AccountType
  balance: number
  emoji: string
  colorClass: string
  /** Titulaire du compte (ex. « Alex », « Sam », « Commun »). */
  holder: string
  /** Date de clôture, `null` si ouvert. Absent tant que la base ne connaît pas la clôture. */
  closedAt?: string | null
}

export type BudgetCategory = {
  id: BudgetCategoryId
  name: string
  emoji: string
  description: string
  colorClass: string
}

export type Transaction = {
  id: string
  title: string
  amount: number
  type: TransactionType
  category: BudgetCategoryId
  accountId: string
  toAccountId?: string
  linkedDebtId?: string
  linkedSavingGoalId?: string
  linkedSinkingFundId?: string
  /** Objectif ou fonds supprimé dont l'argent a été rendu : son montant ne change plus. */
  savingRef?: string
  date: string
  note?: string
  isRecurring?: boolean
}

export type MonthlyBudget = {
  id: string
  category: BudgetCategoryId
  limit: number
  month: string
}

export type SavingGoal = {
  id: string
  title: string
  targetAmount: number
  currentAmount: number
  deadline?: string
  emoji: string
}

export type RecurringType = 'income' | 'expense'

export type RecurringFrequency = 'monthly' | 'quarterly' | 'semiannual' | 'yearly'

export type RecurringPayment = {
  id: string
  title: string
  amount: number
  category: BudgetCategoryId
  accountId: string
  dayOfMonth: number
  isActive: boolean
  /** Charge (sortie) ou revenu (entrée) récurrent. */
  type: RecurringType
  /** Réglée jusqu’à cette date (AAAA-MM-JJ). Absent tant que la migration 0030 n’est pas passée. */
  settledUntil?: string
  /** Date de création, lue seulement : sert à retrouver la dernière charge ajoutée. */
  createdAt?: string
  /** Migration 0041 ; absente, la charge est mensuelle. `amount` est le montant d'un prélèvement. */
  frequency?: RecurringFrequency
  /** Au-delà du mensuel : une échéance de départ, AAAA-MM-JJ. Les suivantes en découlent. */
  firstDueDate?: string
}

export type SinkingFund = {
  id: string
  title: string
  targetAmount: number
  currentAmount: number
  monthlyContribution: number
  emoji: string
}