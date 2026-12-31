import { sumForBudget } from './spending'
import type { BudgetCategoryId, Transaction } from '../types/budget'

/** Ce que l'historique dit des habitudes : dépenses qui reviennent, moyenne par catégorie. */

export type FrequentTransaction = Pick<
  Transaction,
  'title' | 'amount' | 'type' | 'category' | 'accountId'
> & { count: number }

function dayBefore(today: string, days: number): string {
  const [year, month, day] = today.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10)
}

function titleKey(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Mouvements notés au moins deux fois sur 90 jours, avec le dernier montant.
 * Les virements, les récurrents et les mouvements liés (dette, objectif) sont
 * écartés : ils ont déjà leur propre bouton.
 */
export function getFrequentTransactions(
  transactions: Transaction[],
  accountIds: string[],
  today: string,
  limit = 6,
): FrequentTransaction[] {
  const since = dayBefore(today, 90)
  const groups = new Map<string, FrequentTransaction & { date: string }>()

  for (const transaction of transactions) {
    const { title, amount, type, category, accountId, date } = transaction
    if (type === 'transfer' || transaction.isRecurring) continue
    if (transaction.linkedDebtId || transaction.linkedSavingGoalId || transaction.linkedSinkingFundId || transaction.savingRef) continue
    if (date < since || date > today || !accountIds.includes(accountId)) continue

    const key = `${type}|${titleKey(title)}`
    const known = groups.get(key)
    const count = (known?.count ?? 0) + 1
    groups.set(
      key,
      known && known.date >= date
        ? { ...known, count }
        : { title, amount, type, category, accountId, date, count },
    )
  }

  return [...groups.values()]
    .filter((group) => group.count >= 2)
    .sort((a, b) => b.count - a.count || b.date.localeCompare(a.date))
    .slice(0, limit)
    .map(({ title, amount, type, category, accountId, count }) => ({
      title, amount, type, category, accountId, count,
    }))
}

export type SpendingAverage = { amount: number; months: number }

/**
 * Dépense moyenne (ou versement moyen, pour l'épargne) d'une catégorie sur les trois mois qui précèdent `monthKey`.
 * Un mois sans aucune transaction n'était pas suivi : il ne compte pas, sinon
 * il tirerait la moyenne vers le bas.
 */
export function getAverageSpending(
  transactions: Transaction[],
  category: BudgetCategoryId,
  monthKey: string,
): SpendingAverage | null {
  const [year, month] = monthKey.split('-').map(Number)
  let total = 0
  let months = 0

  for (let back = 1; back <= 3; back += 1) {
    const key = new Date(Date.UTC(year, month - 1 - back, 1)).toISOString().slice(0, 7)
    const inMonth = transactions.filter((transaction) => transaction.date.startsWith(key))
    if (inMonth.length === 0) continue
    months += 1
    total += sumForBudget(inMonth.filter((transaction) => transaction.category === category))
  }

  if (months === 0 || total <= 0) return null
  return { amount: Math.round((total / months) * 100) / 100, months }
}
