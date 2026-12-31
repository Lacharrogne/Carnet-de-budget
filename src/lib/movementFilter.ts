import { isSetAside, sumIncome, sumSetAside, sumSpent } from './spending'
import type { BudgetCategoryId, Transaction, TransactionType } from '../types/budget'
import { normalizeLabel } from '../services/categorizationService'
import { amountOf, cents } from './amounts'

/** Recherche et filtres de la page Transactions, gardés dans l'adresse. Tout est pur et testé. */

export type SortOption = 'newest' | 'oldest' | 'highest' | 'lowest'

export type MovementFilters = {
  search: string
  /** `saved` : l'argent mis de côté ou repris, que `expense` et `income` ne montrent pas. */
  type: 'all' | TransactionType | 'saved'
  category: 'all' | BudgetCategoryId
  accountId: string
  from: string
  to: string
  min: string
  max: string
  sort: SortOption
}

export const NO_FILTERS: MovementFilters = {
  search: '', type: 'all', category: 'all', accountId: '', from: '', to: '', min: '', max: '', sort: 'newest',
}

const PARAMS: Record<keyof MovementFilters, string> = {
  search: 'q', type: 'type', category: 'categorie', accountId: 'compte', from: 'du', to: 'au', min: 'min', max: 'max', sort: 'tri',
}
const TYPES = ['income', 'expense', 'transfer', 'saved']
const SORTS = ['oldest', 'highest', 'lowest']
const KEYS = Object.keys(PARAMS) as (keyof MovementFilters)[]

export function readMovementFilters(params: URLSearchParams): MovementFilters {
  const filters: Record<string, string> = { ...NO_FILTERS }
  for (const key of KEYS) {
    const value = params.get(PARAMS[key])
    if (!value) continue
    if (key === 'type' && !TYPES.includes(value)) continue
    if (key === 'sort' && !SORTS.includes(value)) continue
    if ((key === 'from' || key === 'to') && !/^\d{4}-\d{2}-\d{2}$/.test(value)) continue
    filters[key] = value
  }
  return filters as MovementFilters
}

/** Écrit les filtres dans une copie de l'adresse, sans toucher au reste. */
export function writeMovementFilters(params: URLSearchParams, filters: MovementFilters): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const key of KEYS) {
    if (filters[key] === NO_FILTERS[key]) next.delete(PARAMS[key])
    else next.set(PARAMS[key], filters[key])
  }
  return next
}

/** Lien vers les dépenses d'une catégorie sur un mois. */
export function categoryMonthLink(category: BudgetCategoryId, monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const params = writeMovementFilters(new URLSearchParams(), {
    // Sans filtre de type : les remboursements de la catégorie comptent aussi.
    ...NO_FILTERS, category, from: `${monthKey}-01`, to: `${monthKey}-${lastDay}`,
  })
  return `/transactions?${params}`
}

export function hasFilters(filters: MovementFilters): boolean {
  return KEYS.some((key) => filters[key].trim() !== NO_FILTERS[key])
}

/** Un montant tapé dans la recherche : « 12,50 », « 850 € ». */
function searchedAmount(search: string): number | null {
  return /^\d[\d\s]*(?:[.,]\d{1,2})?\s*(?:€|\$|£|CHF)?$/i.test(search.trim()) ? amountOf(search.replace(/€|\$|£|CHF/i, '')) : null
}

/** Tous les mots cherchés sont dans le texte, sans tenir compte des accents ni de l'ordre. */
export function matchesWords(text: string, search: string): boolean {
  const haystack = ` ${normalizeLabel(text)}`
  return normalizeLabel(search).split(' ').every((word) => haystack.includes(` ${word}`))
}

export type MovementNames = {
  accountName: (accountId: string | undefined) => string
  categoryName: (category: BudgetCategoryId) => string
}

export function filterMovements(
  transactions: Transaction[],
  filters: MovementFilters,
  names: MovementNames,
): Transaction[] {
  const min = amountOf(filters.min)
  const max = amountOf(filters.max)
  const amount = searchedAmount(filters.search)

  return transactions
    .filter((transaction) => {
      const { type, category, accountId, toAccountId, date } = transaction
      if (filters.type !== 'all' && (isSetAside(transaction) ? 'saved' : type) !== filters.type) return false
      if (filters.category !== 'all' && category !== filters.category) return false
      if (filters.accountId && accountId !== filters.accountId && toAccountId !== filters.accountId) return false
      if (filters.from && date < filters.from) return false
      if (filters.to && date > filters.to) return false
      if (min !== null && transaction.amount < min) return false
      if (max !== null && transaction.amount > max) return false
      if (!filters.search.trim()) return true
      if (amount !== null && cents(transaction.amount) === amount) return true
      const text = [
        transaction.title,
        transaction.note ?? '',
        names.categoryName(category),
        names.accountName(accountId),
        toAccountId ? names.accountName(toAccountId) : '',
      ].join(' ')
      return matchesWords(text, filters.search)
    })
    .sort((a, b) => {
      if (filters.sort === 'oldest') return a.date.localeCompare(b.date)
      if (filters.sort === 'highest') return b.amount - a.amount || b.date.localeCompare(a.date)
      if (filters.sort === 'lowest') return a.amount - b.amount || b.date.localeCompare(a.date)
      return b.date.localeCompare(a.date)
    })
}

export function sumMovements(transactions: Transaction[]) {
  const income = sumIncome(transactions)
  const expenses = sumSpent(transactions)
  return {
    income,
    expenses,
    net: cents(income - expenses),
    setAside: sumSetAside(transactions),
    transfers: transactions.filter(({ type }) => type === 'transfer').length,
  }
}
