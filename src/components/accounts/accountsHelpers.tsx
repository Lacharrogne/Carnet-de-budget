import { Banknote, CreditCard, Landmark, TrendingUp } from 'lucide-react'
import { getCategoryById } from '../../services/budgetStatsService'
import type {
  Account,
  AccountType,
  BudgetCategory,
  BudgetCategoryId,
  Transaction,
} from '../../types/budget'

export type AccountFormValues = {
  name: string
  type: AccountType
  balance: string
  emoji: string
  holder: string
}

export const ACCOUNT_DRAFT_KEY = 'budget-account-draft'

export function accountDraftHasContent(values: AccountFormValues): boolean {
  return Boolean(
    values.name.trim() || values.balance.trim() || values.holder.trim(),
  )
}

export const defaultAccountFormValues: AccountFormValues = {
  name: '',
  type: 'current',
  balance: '',
  emoji: '🏦',
  holder: '',
}

export const transferCategory: BudgetCategory = {
  id: 'transfer',
  name: 'Virement',
  emoji: '🔁',
  description: 'Mouvement entre deux comptes personnels.',
  colorClass: 'border-slate-900 bg-blue-100 text-blue-900 shadow-md',
}

export function createAccountId() {
  return `account-${Date.now()}`
}

export function getAccountFormValues(account: Account): AccountFormValues {
  return {
    name: account.name,
    type: account.type,
    balance: String(account.balance),
    emoji: account.emoji,
    holder: account.holder ?? '',
  }
}

export function parseAmount(value: string) {
  const normalizedValue = value.trim().replace(',', '.')

  if (!normalizedValue) {
    return 0
  }

  return Number(normalizedValue)
}

export function getAccountTypeLabel(type: AccountType) {
  if (type === 'current') {
    return 'Compte courant'
  }

  if (type === 'savings') {
    return 'Épargne'
  }

  if (type === 'cash') {
    return 'Espèces'
  }

  return 'Investissement'
}

export function getAccountTypeIcon(type: AccountType) {
  if (type === 'current') {
    return <CreditCard className="h-5 w-5" />
  }

  if (type === 'savings') {
    return <Landmark className="h-5 w-5" />
  }

  if (type === 'cash') {
    return <Banknote className="h-5 w-5" />
  }

  return <TrendingUp className="h-5 w-5" />
}

export function getAccountTypeStyle(type: AccountType) {
  if (type === 'current') {
    return 'border-slate-900 bg-blue-100 text-blue-900 shadow-md'
  }

  if (type === 'savings') {
    return 'border-slate-900 bg-emerald-100 text-emerald-900 shadow-md'
  }

  if (type === 'cash') {
    return 'border-slate-900 bg-amber-100 text-amber-900 shadow-md'
  }

  return 'border-slate-900 bg-violet-100 text-violet-900 shadow-md'
}

export function getAccountColorClass(type: AccountType) {
  if (type === 'current') {
    return 'bg-blue-50 text-blue-800 border-blue-100'
  }

  if (type === 'savings') {
    return 'bg-emerald-50 text-emerald-800 border-emerald-100'
  }

  if (type === 'cash') {
    return 'bg-amber-50 text-amber-800 border-amber-100'
  }

  return 'bg-violet-50 text-violet-800 border-violet-100'
}

export function getTransactionCategory(categoryId: BudgetCategoryId) {
  if (categoryId === 'transfer') {
    return transferCategory
  }

  return getCategoryById(categoryId)
}

export function isTransactionLinkedToAccount(
  transaction: Transaction,
  accountId: string,
) {
  return (
    transaction.accountId === accountId || transaction.toAccountId === accountId
  )
}

export function getTransactionAccountLabel({
  transaction,
  sourceAccountName,
  destinationAccountName,
}: {
  transaction: Transaction
  sourceAccountName: string
  destinationAccountName?: string
}) {
  if (transaction.type === 'transfer') {
    return `${sourceAccountName} → ${destinationAccountName ?? 'Compte inconnu'}`
  }

  return sourceAccountName
}
