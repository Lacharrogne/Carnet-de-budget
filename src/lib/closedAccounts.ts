import type { Account, RecurringPayment } from '../types/budget'

/**
 * Compte clôturé : gardé pour son historique, plus proposé à la saisie. On ne
 * clôture qu'un compte à zéro sans charge fixe active : aucun total ne bouge.
 */
export const isClosed = (account: Account) => Boolean(account.closedAt)

/** Comptes proposés à la saisie, plus ceux de `keepIds` (mouvement qu'on modifie). */
export function openAccounts(accounts: Account[], keepIds: (string | undefined)[] = []): Account[] {
  return accounts.filter((account) => !isClosed(account) || keepIds.includes(account.id))
}

/** Pourquoi ce compte ne peut pas encore être clôturé, ou '' s'il peut l'être. */
export function getClosingProblem(account: Account, payments: RecurringPayment[]): string {
  if (Math.round(account.balance * 100) !== 0) {
    return 'Son solde doit être à 0 €. Virez d’abord ce qui reste vers un autre compte, ou corrigez le solde.'
  }

  const active = payments.filter((payment) => payment.accountId === account.id && payment.isActive)
  if (active.length === 0) return ''

  const names = active.slice(0, 3).map((payment) => `« ${payment.title} »`).join(', ')
  const more = active.length > 3 ? ` et ${active.length - 3} de plus` : ''
  return `Des charges ou revenus fixes l’utilisent encore : ${names}${more}. Changez leur compte ou mettez-les en pause.`
}
