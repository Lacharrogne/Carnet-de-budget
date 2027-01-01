import { amountText } from '../../lib/amounts'
import { getCategoryById } from '../../services/budgetStatsService'
import type {
  Account,
  BudgetCategory,
  BudgetCategoryId,
  Transaction,
  TransactionType,
} from '../../types/budget'
import { chooseAccounts } from '../../lib/accountChoice'
import type { SplitPart } from '../../lib/splitMovement'
import { localDateKey } from '../../lib/dateKey'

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
  /** Morceaux du montant rangés dans une autre catégorie (dépenses seulement). */
  parts?: SplitPart[]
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

/** Formulaire vide. Le compte reste à remplir : `normalizeFormValues` le choisit à l'affichage. */
export function getDefaultFormValues(): TransactionFormValues {
  return {
    title: '',
    amount: '',
    type: 'expense',
    category: 'groceries',
    accountId: '',
    toAccountId: '',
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

/** Ajoute le compte proposé tant qu'aucun n'est choisi. */
export function normalizeFormValues(
  values: TransactionFormValues,
  accounts: Account[],
  transactions: Transaction[],
): TransactionFormValues {
  if (values.accountId || accounts.length === 0) {
    return values
  }

  return { ...values, ...chooseAccounts(values.type, accounts, { transactions }) }
}

export function getTransactionFormValues(
  transaction: Transaction,
): TransactionFormValues {
  return {
    title: transaction.title,
    amount: amountText(transaction.amount),
    type: transaction.type,
    category: transaction.category,
    accountId: transaction.accountId,
    toAccountId: transaction.toAccountId ?? '',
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

export { parseAmount } from '../../lib/amounts'

export function getTransactionDateLabel(date: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00`))
}
