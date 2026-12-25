import type { Account } from '../types/budget'
import type { Debt } from '../types/debt'
import type { Investment } from '../types/investment'
import { cents } from './amounts'

/** Patrimoine : le même calcul pour l'accueil, l'analyse et la page Patrimoine. */
export type NetWorth = {
  liquid: number
  investments: number
  debts: number
  assets: number
  net: number
  /** Comptes « investissement » laissés de côté, leurs placements étant déjà détaillés. */
  ignored: number
}

const sum = <T,>(items: T[], value: (item: T) => number) =>
  cents(items.reduce((total, item) => total + value(item), 0))

export function getNetWorth(accounts: Account[], investments: Investment[], debts: Debt[]): NetWorth {
  const liquid = sum(accounts, (account) => (account.type === 'investment' ? 0 : account.balance))
  const invested = sum(accounts, (account) => (account.type === 'investment' ? account.balance : 0))
  const detailed = sum(investments, (investment) => investment.currentValue)
  const owed = sum(debts, (debt) => debt.remainingAmount)
  // Sans placement détaillé, rien ne ferait doublon : le compte compte.
  const isDetailed = investments.length > 0
  const total = isDetailed ? detailed : invested
  const assets = cents(liquid + total)

  return {
    liquid,
    investments: total,
    debts: owed,
    assets,
    net: cents(assets - owed),
    ignored: isDetailed ? invested : 0,
  }
}
