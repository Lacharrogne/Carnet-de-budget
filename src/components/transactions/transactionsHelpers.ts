import { getCategoryById } from '../../services/budgetStatsService'
import type {
  Account,
  BudgetCategory,
  BudgetCategoryId,
  Transaction,
  TransactionType,
} from '../../types/budget'
import { localDateKey } from '../../lib/dateKey'

export type SortOption = 'newest' | 'oldest' | 'highest' | 'lowest'

export type TransactionFormValues = {
  title: string
  amount: string
  type: TransactionType
  category: BudgetCategoryId
  accountId: string
  toAccountId: string
  date: string
  note: string
  isRecurring: boolean
}

export const transferCategory: BudgetCategory = {
  id: 'transfer',
  name: 'Virement',
  emoji: '🔁',
  description: 'Mouvement entre deux comptes personnels.',
  colorClass: 'border-slate-900 bg-blue-100 text-blue-900 shadow-md',
}

/** Nombre de transactions affichées par page (pagination « Voir plus »). */
export const PAGE_SIZE = 20

export function getTodayDate() {
  return localDateKey()
}

export function createTransactionId() {
  return `transaction-${Date.now()}`
}

export function getFirstDestinationAccountId(
  accounts: Account[],
  sourceAccountId: string,
) {
  return accounts.find((account) => account.id !== sourceAccountId)?.id ?? ''
}

export function getDefaultFormValues(accounts: Account[]): TransactionFormValues {
  const accountId = accounts[0]?.id ?? ''

  return {
    title: '',
    amount: '',
    type: 'expense',
    category: 'groceries',
    accountId,
    toAccountId: getFirstDestinationAccountId(accounts, accountId),
    date: getTodayDate(),
    note: '',
    isRecurring: false,
  }
}

export const TRANSACTION_DRAFT_KEY = 'budget-transaction-draft'

/** Une saisie mérite-t-elle d'être conservée / restaurée ? */
export function transactionDraftHasContent(values: TransactionFormValues): boolean {
  return Boolean(
    values.title.trim() || values.amount.trim() || values.note.trim(),
  )
}

export function normalizeFormValues(
  values: TransactionFormValues,
  accounts: Account[],
) {
  if (values.accountId || accounts.length === 0) {
    return values
  }

  return getDefaultFormValues(accounts)
}

export function getTransactionFormValues(
  transaction: Transaction,
  accounts: Account[],
): TransactionFormValues {
  return {
    title: transaction.title,
    amount: String(transaction.amount),
    type: transaction.type,
    category: transaction.category,
    accountId: transaction.accountId,
    toAccountId:
      transaction.toAccountId ??
      getFirstDestinationAccountId(accounts, transaction.accountId),
    date: transaction.date,
    note: transaction.note ?? '',
    isRecurring: transaction.isRecurring ?? false,
  }
}

export function getTransactionCategory(categoryId: BudgetCategoryId) {
  if (categoryId === 'transfer') {
    return transferCategory
  }

  return getCategoryById(categoryId)
}

export function getTransactionTypeLabel(type: TransactionType) {
  if (type === 'income') {
    return 'Revenu'
  }

  if (type === 'expense') {
    return 'Dépense'
  }

  return 'Virement'
}

export function parseAmount(value: string) {
  const normalizedValue = value.trim().replace(',', '.')

  if (!normalizedValue) {
    return 0
  }

  return Number(normalizedValue)
}

export function getTransactionDateLabel(date: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00`))
}
