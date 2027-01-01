import type { Account, BudgetCategoryId, SavingGoal, SinkingFund, Transaction } from '../types/budget'
import { cents } from './amounts'
import { isClosed } from './closedAccounts'

/**
 * Argent d'un objectif ou d'un fonds : d'où il vient, et comment le rendre.
 * Pur et testé. Mêmes règles que `release_savings` (migration 0038).
 *
 * Deux sortes d'argent dans une épargne :
 * - versé depuis un compte : une dépense « Épargne » liée. Il a quitté ce compte
 *   et compte à part dans le patrimoine ;
 * - « déjà mis de côté », tapé à la main : il dort encore sur un compte. On ne
 *   le rend jamais, il serait compté deux fois.
 */
export type SavingKind = 'goal' | 'fund'
export type SavingItem = Pick<SavingGoal | SinkingFund, 'id' | 'title' | 'currentAmount'>
export type SavingSource = { accountId: string; amount: number }

export type ReleaseChoice =
  /** Remis sur les comptes d'où il vient. */
  | { to: 'origin' }
  | { to: 'account'; accountId: string }
  /** Dépensé : le retour et l'achat sont notés ensemble, le solde ne bouge pas. */
  | { to: 'spent'; accountId: string; category: BudgetCategoryId }

/** Versé (+) ou rendu (−) par ce mouvement, dans l'épargne qui lui est liée. */
export function savedBy(transaction: Transaction): number {
  if (transaction.category !== 'savings' || transaction.type === 'transfer') return 0
  if (!transaction.linkedSavingGoalId && !transaction.linkedSinkingFundId) return 0
  return transaction.type === 'income' ? -transaction.amount : transaction.amount
}

/** Argent versé depuis des comptes et encore là, par compte d'origine, du plus récent au plus ancien. */
export function getSavingSources(item: SavingItem, transactions: Transaction[]): SavingSource[] {
  const linked = transactions.filter(
    (transaction) =>
      (transaction.linkedSavingGoalId ?? transaction.linkedSinkingFundId) === item.id && savedBy(transaction) !== 0,
  )
  const moved = linked.reduce((total, transaction) => total + savedBy(transaction), 0)
  let left = cents(Math.max(0, Math.min(item.currentAmount, moved)))
  const sources = new Map<string, number>()
  // Ce qui a déjà été rendu l'a été sur les versements les plus anciens.
  for (const deposit of linked.filter(({ type }) => type === 'expense').sort((a, b) => b.date.localeCompare(a.date))) {
    if (left <= 0) break
    const amount = Math.min(left, deposit.amount)
    sources.set(deposit.accountId, cents((sources.get(deposit.accountId) ?? 0) + amount))
    left = cents(left - amount)
  }
  return [...sources].map(([accountId, amount]) => ({ accountId, amount }))
}

export const totalOf = (sources: SavingSource[]) => cents(sources.reduce((total, { amount }) => total + amount, 0))

/** Compte où noter un achat payé avec cette épargne : le plus gros compte d'origine encore ouvert. */
export function getMainAccountId(sources: SavingSource[], accounts: Account[]): string {
  const open = accounts.filter((account) => !isClosed(account))
  const main = [...sources]
    .sort((a, b) => b.amount - a.amount)
    .find(({ accountId }) => open.some(({ id }) => id === accountId))
  return main?.accountId ?? open[0]?.id ?? ''
}

/** Mouvements à noter pour rendre l'argent. Les retours font exactement la somme des sources. */
export function buildRelease({
  kind,
  item,
  sources,
  choice,
  date,
  newId,
}: {
  kind: SavingKind
  item: SavingItem
  sources: SavingSource[]
  choice: ReleaseChoice
  date: string
  newId: () => string
}): Transaction[] {
  const total = totalOf(sources)
  if (total <= 0) return []
  const name = `${kind === 'goal' ? 'de l’objectif' : 'de la dépense à prévoir'} "${item.title}"`
  const common = {
    date,
    isRecurring: false,
    ...(kind === 'goal' ? { linkedSavingGoalId: item.id } : { linkedSinkingFundId: item.id }),
  }
  const targets = choice.to === 'origin' ? sources : [{ accountId: choice.accountId, amount: total }]
  const returns = targets.map(({ accountId, amount }): Transaction => ({
    ...common,
    id: newId(),
    title: `Retour d’épargne ${item.title}`,
    amount,
    type: 'income',
    category: 'savings',
    accountId,
    note: `Argent repris ${name}.`,
  }))
  if (choice.to !== 'spent') return returns
  return [
    ...returns,
    {
      ...common,
      id: newId(),
      title: item.title,
      amount: total,
      type: 'expense',
      category: choice.category,
      accountId: choice.accountId,
      note: `Payé avec l’argent ${name}.`,
    },
  ]
}
