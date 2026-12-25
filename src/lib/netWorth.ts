import type { Account, SavingGoal, SinkingFund, Transaction } from '../types/budget'
import type { Debt } from '../types/debt'
import type { Investment } from '../types/investment'
import { cents } from './amounts'

/** Patrimoine : le même calcul pour l'accueil, l'analyse et la page Patrimoine. */
export type NetWorth = {
  liquid: number
  /** Sorti des comptes pour un objectif ou un fonds : cet argent est toujours à soi. */
  setAside: number
  investments: number
  debts: number
  assets: number
  net: number
  /** Comptes « investissement » laissés de côté, leurs placements étant déjà détaillés. */
  ignored: number
}

const sum = <T,>(items: T[], value: (item: T) => number) =>
  cents(items.reduce((total, item) => total + value(item), 0))

/**
 * Argent mis de côté depuis un compte vers un objectif ou un fonds existant.
 * Le montant « déjà mis de côté » tapé à la main n'y est pas : il dort en
 * général encore sur un compte, et serait compté deux fois.
 */
export function getSetAside(
  accounts: Account[],
  transactions: Transaction[],
  goals: SavingGoal[],
  funds: SinkingFund[],
): number {
  const accountIds = new Set(accounts.map((account) => account.id))
  const moved = new Map<string, number>()
  for (const transaction of transactions) {
    const target = transaction.linkedSavingGoalId ?? transaction.linkedSinkingFundId
    if (!target || transaction.type !== 'expense' || !accountIds.has(transaction.accountId)) continue
    moved.set(target, (moved.get(target) ?? 0) + transaction.amount)
  }
  return sum([...goals, ...funds], (item) =>
    Math.max(0, Math.min(item.currentAmount, moved.get(item.id) ?? 0)),
  )
}

export function getNetWorth(
  accounts: Account[],
  investments: Investment[],
  debts: Debt[],
  setAside = 0,
): NetWorth {
  const liquid = sum(accounts, (account) => (account.type === 'investment' ? 0 : account.balance))
  const invested = sum(accounts, (account) => (account.type === 'investment' ? account.balance : 0))
  const detailed = sum(investments, (investment) => investment.currentValue)
  const owed = sum(debts, (debt) => debt.remainingAmount)
  // Sans placement détaillé, rien ne ferait doublon : le compte compte.
  const isDetailed = investments.length > 0
  const total = isDetailed ? detailed : invested
  const assets = cents(liquid + setAside + total)

  return {
    liquid,
    setAside,
    investments: total,
    debts: owed,
    assets,
    net: cents(assets - owed),
    ignored: isDetailed ? invested : 0,
  }
}
