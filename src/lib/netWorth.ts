import type { Account, SavingGoal, SinkingFund, Transaction } from '../types/budget'
import type { Debt } from '../types/debt'
import type { Investment } from '../types/investment'
import { cents } from './amounts'
import { getSavingSources } from './savings'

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
  const linked = transactions.filter(({ linkedSavingGoalId, linkedSinkingFundId }) => linkedSavingGoalId ?? linkedSinkingFundId)
  return sum([...goals, ...funds], (item) =>
    sum(getSavingSources(item, linked).filter(({ accountId }) => accountIds.has(accountId)), ({ amount }) => amount),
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
