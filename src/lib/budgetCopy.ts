import type { BudgetShare } from './budgetSharing'
import type {
  Account,
  MonthlyBudget,
  RecurringPayment,
  SavingGoal,
  SinkingFund,
  Transaction,
} from '../types/budget'
import type { Debt } from '../types/debt'
import type { Investment } from '../types/investment'

/**
 * Dernière version lue de chaque carnet, pour l'ouvrir sans réseau. Elle ne
 * sert **qu'à l'affichage** : aucun solde ne se calcule à partir d'elle avant
 * d'être écrit en base.
 */
export type BudgetLists = {
  accounts: Account[]
  transactions: Transaction[]
  monthlyBudgets: MonthlyBudget[]
  recurringPayments: RecurringPayment[]
  savingGoals: SavingGoal[]
  sinkingFunds: SinkingFund[]
  debts: Debt[]
  investments: Investment[]
}

const PREFIX = 'cb-copy:'
const listsKey = (userId: string, ownerId: string) => `${PREFIX}${userId}:${ownerId}`
const sharesKey = (userId: string) => `${PREFIX}${userId}:shares`

function read<T>(key: string): T | null {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

function keep(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Plus de place : une copie périmée serait pire que pas de copie.
    window.localStorage.removeItem(key)
  }
}

export const readBudgetCopy = (userId: string, ownerId: string) =>
  read<BudgetLists>(listsKey(userId, ownerId))
export const keepBudgetCopy = (userId: string, ownerId: string, lists: BudgetLists) =>
  keep(listsKey(userId, ownerId), lists)

export const readSharesCopy = (userId: string) => read<BudgetShare[]>(sharesKey(userId))
export const keepSharesCopy = (userId: string, shares: BudgetShare[]) =>
  keep(sharesKey(userId), shares)

/** À la déconnexion : plus rien du carnet ne reste lisible sur l'appareil. */
export function forgetBudgetCopies(userId: string) {
  for (const key of Object.keys(window.localStorage)) {
    if (key.startsWith(`${PREFIX}${userId}:`)) window.localStorage.removeItem(key)
  }
}
