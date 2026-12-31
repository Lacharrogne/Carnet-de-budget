import type { Account, AccountType, RecurringPayment, Transaction } from '../types/budget'
import { isSetAside } from './spending'

/**
 * Compte proposé à l'ouverture d'un formulaire. Tous les formulaires passent par
 * `chooseAccounts` : ne jamais prendre `accounts[0]`, qui est le dernier compte créé.
 *
 * 1. Le dernier compte utilisé pour la même opération.
 * 2. Sinon le premier compte courant, puis les espèces.
 * 3. Un livret ou un placement n'est jamais proposé pour une sortie d'argent,
 *    même s'il a servi la dernière fois, sauf s'il est le seul compte.
 *
 * Pour un virement : du compte courant vers l'épargne.
 */
export type AccountUse =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'recurringExpense'
  | 'recurringIncome'
  | 'debt'
  | 'saving'
  /** Relevé importé, argent d'un objectif rendu : aucun historique à suivre. */
  | 'other'

export type AccountHistory = { transactions?: Transaction[]; payments?: RecurringPayment[] }

const ORDER: AccountType[] = ['current', 'cash', 'savings', 'investment']
const DESTINATION_ORDER: AccountType[] = ['savings', 'current', 'cash', 'investment']

/** Sorties d'argent : plutôt ne rien proposer qu'un livret choisi à la place de la personne. */
const SPENDING: ReadonlySet<AccountUse> = new Set<AccountUse>(['expense', 'recurringExpense', 'debt'])

const byType = (accounts: Account[], order: AccountType[]) =>
  [...accounts].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))

/** Ordre des comptes dans une liste : les comptes courants d'abord. */
export const sortAccounts = (accounts: Account[]) => byType(accounts, ORDER)

const isLinked = (movement: Transaction) =>
  Boolean(movement.linkedDebtId || movement.linkedSavingGoalId || movement.linkedSinkingFundId || movement.savingRef)

function isSameUse(use: AccountUse, movement: Transaction): boolean {
  switch (use) {
    case 'expense':
    case 'income':
      return movement.type === use && !movement.isRecurring && !isLinked(movement) && !isSetAside(movement)
    case 'transfer':
      return movement.type === 'transfer'
    case 'debt':
      return Boolean(movement.linkedDebtId)
    case 'saving':
      return movement.type === 'expense' && isSetAside(movement)
    default:
      return false
  }
}

/** Comptes des opérations du même genre, avec leur date. */
function pastUses(use: AccountUse, { transactions = [], payments = [] }: AccountHistory) {
  if (use === 'recurringExpense' || use === 'recurringIncome') {
    const type = use === 'recurringIncome' ? 'income' : 'expense'
    return payments
      .filter((payment) => payment.type === type)
      .map(({ accountId, createdAt = '' }) => ({ accountId, toAccountId: undefined, date: createdAt }))
  }
  return transactions.filter((movement) => isSameUse(use, movement))
}

/** Le plus récent des comptes utilisés parmi `allowed` ; à date égale, le premier de la liste. */
function lastUsed(ids: { id: string | undefined; date: string }[], allowed: Account[]) {
  let last: { id: string; date: string } | undefined
  for (const { id, date } of ids) {
    if (id && allowed.some((account) => account.id === id) && (!last || date > last.date)) last = { id, date }
  }
  return last?.id
}

/**
 * Compte (et destination d'un virement) à présélectionner parmi `accounts`, les
 * comptes ouverts. `from` : compte source déjà choisi, seule la destination change.
 * Rend `''` quand la personne doit choisir elle-même.
 */
export function chooseAccounts(
  use: AccountUse,
  accounts: Account[],
  history: AccountHistory = {},
  from?: string,
): { accountId: string; toAccountId: string } {
  const past = pastUses(use, history)
  const everyday = sortAccounts(accounts).filter(({ type }) => type === 'current' || (type === 'cash' && use !== 'transfer'))
  const canUseAny = !SPENDING.has(use) || accounts.length === 1
  const accountId =
    from ??
    lastUsed(past.map((item) => ({ id: item.accountId, date: item.date })), everyday) ??
    everyday[0]?.id ??
    (canUseAny ? sortAccounts(accounts)[0]?.id : undefined) ??
    ''

  if (use !== 'transfer') return { accountId, toAccountId: '' }

  // D'un livret, l'argent revient d'abord sur un compte courant.
  const source = accounts.find((account) => account.id === accountId)
  const isFromSavings = source?.type === 'savings' || source?.type === 'investment'
  const others = byType(
    accounts.filter((account) => account.id !== accountId),
    isFromSavings ? ORDER : DESTINATION_ORDER,
  )
  const best = others.filter((account) => account.type === others[0].type)
  return {
    accountId,
    toAccountId: lastUsed(past.map((item) => ({ id: item.toAccountId, date: item.date })), best) ?? best[0]?.id ?? '',
  }
}

/**
 * La nature change en cours de saisie (dépense, revenu, virement) : le compte
 * suit la nouvelle nature, sauf si la personne en avait choisi un autre.
 */
export function followUse(
  chosenId: string,
  previous: AccountUse,
  next: AccountUse,
  accounts: Account[],
  history: AccountHistory,
) {
  const isUntouched = chosenId === chooseAccounts(previous, accounts, history).accountId
  return chooseAccounts(next, accounts, history, isUntouched ? undefined : chosenId)
}
