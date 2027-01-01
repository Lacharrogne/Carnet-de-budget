import type { BudgetCategoryId, Transaction } from '../types/budget'

/**
 * Ce qui compte comme revenu ou comme dépense. Pur et testé : tous les totaux
 * passent par ici, sinon deux pages ne donneraient pas le même chiffre.
 *
 * Un remboursement est de l'argent reçu rangé dans une catégorie de dépense
 * (« Remboursement Zara » en Shopping). Il fait baisser cette dépense au lieu
 * de gonfler les revenus. Un revenu récurrent (loyer perçu, aide au logement)
 * reste un revenu.
 *
 * Mettre de l'argent de côté n'est pas dépenser. Une sortie rangée en Épargne ou
 * en Investissements, reliée à un objectif ou saisie à la main, compte à part
 * (`sumSetAside`), jamais dans les dépenses. L'argent repris d'un objectif s'en
 * déduit : ce n'est pas un revenu. Même règle dans le Hub.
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

const SET_ASIDE_CATEGORIES: ReadonlySet<BudgetCategoryId> = new Set<BudgetCategoryId>(['savings', 'investment'])

export const isSetAsideCategory = (category: BudgetCategoryId) => SET_ASIDE_CATEGORIES.has(category)

type Movement = Pick<
  Transaction,
  'type' | 'amount' | 'category' | 'title' | 'isRecurring' | 'linkedSavingGoalId' | 'linkedSinkingFundId' | 'savingRef'
>

export const isSpendingCategory = (category: BudgetCategoryId) => SPENDING_CATEGORIES.has(category)

/** Dans « Autre », un revenu peut être un cadeau : seul le nom dit que c'est un remboursement. */
const saysRefund = (title: string | undefined) => /^\s*rembours/i.test(title ?? '')

/** Retour d'argent mis de côté ; les intérêts d'un livret, eux, ne sont liés à rien. */
export const isSavingReturn = (movement: Omit<Movement, 'amount'>) =>
  movement.type === 'income' &&
  movement.category === 'savings' &&
  Boolean(movement.linkedSavingGoalId || movement.linkedSinkingFundId || movement.savingRef)

/** Argent mis de côté ou placé, ou repris d'une épargne. */
export const isSetAside = (movement: Omit<Movement, 'amount'>) =>
  (movement.type === 'expense' && isSetAsideCategory(movement.category)) || isSavingReturn(movement)

/** Achat payé avec l'argent d'un objectif ou d'un fonds. */
export const isPaidFromSavings = (movement: Omit<Movement, 'amount'>) =>
  movement.type === 'expense' &&
  !isSetAside(movement) &&
  Boolean(movement.linkedSavingGoalId || movement.linkedSinkingFundId || movement.savingRef)

export function isRefund(movement: Omit<Movement, 'amount'>) {
  if (movement.type !== 'income' || movement.isRecurring) return false
  if (isSavingReturn(movement)) return true
  return isSpendingCategory(movement.category) || (movement.category === 'other' && saysRefund(movement.title))
}

/** Argent rendu sur une dépense : ce que l'écran appelle « Remboursement », sans les retours d'épargne. */
export const isExpenseRefund = (movement: Omit<Movement, 'amount'>) => isRefund(movement) && !isSavingReturn(movement)

/** Une dépense dont on peut noter le remboursement. */
export const canBeRefunded = (movement: Pick<Transaction, 'type' | 'category'>) =>
  movement.type === 'expense' && (isSpendingCategory(movement.category) || movement.category === 'other')

export const incomeOf = (movement: Movement) =>
  movement.type === 'income' && !isRefund(movement) ? movement.amount : 0

/** Dépense réelle, sans l'argent mis de côté ; négatif pour un remboursement. */
export function spentOn(movement: Movement) {
  if (isSetAside(movement)) return 0
  if (movement.type === 'expense') return movement.amount
  return isRefund(movement) ? -movement.amount : 0
}

/** Mis de côté ou placé ; négatif pour l'argent repris. */
export function setAsideOn(movement: Movement) {
  if (!isSetAside(movement)) return 0
  return movement.type === 'income' ? -movement.amount : movement.amount
}

const cents = (value: number) => Math.round(value * 100) / 100
export const sumIncome = (movements: Movement[]) =>
  cents(movements.reduce((total, movement) => total + incomeOf(movement), 0))
export const sumSpent = (movements: Movement[]) =>
  cents(movements.reduce((total, movement) => total + spentOn(movement), 0))

export type SetAside = {
  /** Négatif quand on a repris plus qu'on n'a mis. */
  total: number
  /** Dont Investissements. */
  invested: number
}

export function sumSetAside(movements: Movement[]): SetAside {
  const sum = (list: Movement[]) => cents(list.reduce((total, movement) => total + setAsideOn(movement), 0))
  return { total: sum(movements), invested: sum(movements.filter(({ category }) => category === 'investment')) }
}

/** Ce qui remplit le budget d'une catégorie : ses dépenses, ou ses versements pour l'épargne. */
export const sumForBudget = (movements: Movement[]) => cents(sumSpent(movements) + sumSetAside(movements).total)

/** Part des revenus qui n'a pas été dépensée, en % ; `null` sans revenu. L'argent mis de côté ne la baisse pas. */
export const getSavingsRate = (income: number, spent: number): number | null =>
  income > 0 ? Math.round(((income - spent) / income) * 100) : null

/** Une phrase pour le résultat du mois. */
export function describeMonthResult(income: number, spent: number): string {
  if (income <= 0) return 'Aucun revenu noté ce mois-ci\u00a0: ajoutez-les pour les comparer à vos dépenses.'
  if (cents(income - spent) < 0) return 'Vous avez dépensé plus que vos revenus enregistrés ce mois-ci.'
  return 'Vos revenus couvrent vos dépenses du mois.'
}

export function movementLabel(movement: Omit<Movement, 'amount'>): string {
  if (isSavingReturn(movement)) return 'Retour d’épargne'
  if (isSetAside(movement)) return 'Mis de côté'
  if (isExpenseRefund(movement)) return 'Remboursement'
  return { income: 'Revenu', expense: 'Dépense', transfer: 'Virement' }[movement.type]
}

/** Dépense nette par catégorie ; une catégorie entièrement remboursée disparaît. */
export function spentByCategory(movements: Movement[]): Map<BudgetCategoryId, number> {
  const totals = new Map<BudgetCategoryId, number>()
  for (const movement of movements) {
    const amount = spentOn(movement)
    if (amount !== 0) totals.set(movement.category, (totals.get(movement.category) ?? 0) + amount)
  }
  return new Map([...totals].map(([id, amount]) => [id, cents(amount)] as const).filter(([, amount]) => amount > 0))
}
