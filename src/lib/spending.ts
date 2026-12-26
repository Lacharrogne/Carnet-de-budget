import type { BudgetCategoryId, Transaction } from '../types/budget'

/**
 * Ce qui compte comme revenu ou comme dépense. Pur et testé : tous les totaux
 * passent par ici, sinon deux pages ne donneraient pas le même chiffre.
 *
 * Un remboursement est de l'argent reçu rangé dans une catégorie de dépense
 * (« Remboursement Zara » en Shopping). Il fait baisser cette dépense au lieu
 * de gonfler les revenus. Un revenu récurrent (loyer perçu, aide au logement)
 * reste un revenu.
 */
const SPENDING_CATEGORIES: ReadonlySet<BudgetCategoryId> = new Set<BudgetCategoryId>([
  'groceries',
  'housing',
  'transport',
  'leisure',
  'health',
  'subscriptions',
  'restaurant',
  'shopping',
])

type Movement = Pick<Transaction, 'type' | 'amount' | 'category' | 'title' | 'isRecurring'>

export const isSpendingCategory = (category: BudgetCategoryId) => SPENDING_CATEGORIES.has(category)

/** Dans « Autre », un revenu peut être un cadeau : seul le nom dit que c'est un remboursement. */
const saysRefund = (title: string | undefined) => /^\s*rembours/i.test(title ?? '')

export function isRefund(movement: Omit<Movement, 'amount'>) {
  if (movement.type !== 'income' || movement.isRecurring) return false
  return isSpendingCategory(movement.category) || (movement.category === 'other' && saysRefund(movement.title))
}

/** Une dépense dont on peut noter le remboursement. */
export const canBeRefunded = (movement: Pick<Transaction, 'type' | 'category'>) =>
  movement.type === 'expense' && (isSpendingCategory(movement.category) || movement.category === 'other')

export const incomeOf = (movement: Movement) =>
  movement.type === 'income' && !isRefund(movement) ? movement.amount : 0

/** Négatif pour un remboursement. */
export function spentOn(movement: Movement) {
  if (movement.type === 'expense') return movement.amount
  return isRefund(movement) ? -movement.amount : 0
}

const cents = (value: number) => Math.round(value * 100) / 100
export const sumIncome = (movements: Movement[]) =>
  cents(movements.reduce((total, movement) => total + incomeOf(movement), 0))
export const sumSpent = (movements: Movement[]) =>
  cents(movements.reduce((total, movement) => total + spentOn(movement), 0))

/** Dépense nette par catégorie ; une catégorie entièrement remboursée disparaît. */
export function spentByCategory(movements: Movement[]): Map<BudgetCategoryId, number> {
  const totals = new Map<BudgetCategoryId, number>()
  for (const movement of movements) {
    const amount = spentOn(movement)
    if (amount !== 0) totals.set(movement.category, (totals.get(movement.category) ?? 0) + amount)
  }
  return new Map([...totals].map(([id, amount]) => [id, cents(amount)] as const).filter(([, amount]) => amount > 0))
}
