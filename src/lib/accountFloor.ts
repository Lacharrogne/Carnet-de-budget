import type { Account, AccountType } from '../types/budget'
import { formatCurrency } from '../utils/formatCurrency'
import { amountOf, cents } from './amounts'
import { mergeBalanceUpdates, type BalanceUpdate } from './transactionEffects'

/**
 * Un compte d'épargne ou d'espèces ne passe jamais sous zéro. Pur et testé.
 * La base applique la même règle (migration 0038) : ici, on l'explique avant.
 */
const FLOORED: Partial<Record<AccountType, string>> = {
  savings: 'un compte d’épargne',
  cash: 'un compte d’espèces',
}

export const hasFloor = (type: AccountType) => type in FLOORED

/** Ce qu'on peut sortir de ce compte ; `null` s'il peut passer à découvert. */
export const availableOn = (account: Pick<Account, 'type' | 'balance'>): number | null =>
  hasFloor(account.type) ? Math.max(0, account.balance) : null

/** Montant tapé, ramené à ce que ce compte peut donner ; vide s'il n'a rien. */
export function withinAccount(account: Pick<Account, 'type' | 'balance'> | undefined, amount: string): string {
  const available = account ? availableOn(account) : null
  if (available === null || (amountOf(amount) ?? 0) <= available) return amount
  return available > 0 ? String(available) : ''
}

/** Rend `''`, ou pourquoi ces changements de solde sont refusés. Remonter un solde négatif reste permis. */
export function floorProblem(accounts: Account[], updates: BalanceUpdate[]): string {
  for (const { accountId, amount } of mergeBalanceUpdates(updates)) {
    const account = accounts.find(({ id }) => id === accountId)
    if (!account || amount >= 0 || !hasFloor(account.type) || cents(account.balance + amount) >= 0) continue
    return `Il y a ${formatCurrency(account.balance)} sur «\u00a0${account.name}\u00a0» : ${FLOORED[account.type]} ne peut pas passer sous zéro.`
  }
  return ''
}

/** Même règle pour un solde tapé à la main ; `known` est le compte avant la modification. */
export function typedBalanceProblem(account: Pick<Account, 'type' | 'balance'>, known?: Pick<Account, 'type' | 'balance'>): string {
  if (!hasFloor(account.type) || account.balance >= 0) return ''
  if (known && hasFloor(known.type) && account.balance >= known.balance) return ''
  return `Le solde ne peut pas être négatif : ${FLOORED[account.type]} ne passe jamais sous zéro.`
}
