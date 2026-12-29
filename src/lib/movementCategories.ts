import { budgetCategories } from '../data/budgetCategories'
import type { BudgetCategory, BudgetCategoryId } from '../types/budget'
import { isSpendingCategory } from './spending'

/** Salaire et aides, intérêts d'un livret, dividendes, cadeau. */
const INCOME: BudgetCategoryId[] = ['salary', 'savings', 'investment', 'other']

/**
 * Catégories proposées pour un mouvement. Pur et testé.
 *
 * Un revenu rangé dans une catégorie de dépense est un remboursement
 * (`spending.ts`) : ces catégories ne sont proposées que si la personne le dit.
 * `keep` : catégorie déjà enregistrée, qui reste au choix même si elle ne
 * convient plus. Un mouvement existant ne change jamais tout seul.
 */
export function categoriesFor(
  type: 'expense' | 'income',
  { isRefund = false, keep }: { isRefund?: boolean; keep?: BudgetCategoryId } = {},
): BudgetCategory[] {
  return budgetCategories.filter(({ id }) => {
    if (id === 'transfer') return false
    if (id === keep) return true
    if (type === 'expense') return id !== 'salary'
    return isRefund ? isSpendingCategory(id) : INCOME.includes(id)
  })
}

/** Garde la catégorie si elle convient au mouvement, sinon la remplace. */
export function fittingCategory(type: 'expense' | 'income', category: BudgetCategoryId): BudgetCategoryId {
  const isRefund = type === 'income' && isSpendingCategory(category)
  const fits = categoriesFor(type, { isRefund }).some(({ id }) => id === category)
  if (fits) return category
  return type === 'income' ? 'salary' : 'other'
}
