import type { BudgetCategoryId, MonthlyBudget } from '../../types/budget'
import {
  addMissingMonthlyBudgets,
  removeMonthlyBudget,
  removeMonthlyBudgetsForMonth,
  saveMonthlyBudget,
} from '../../services/monthlyBudgetsSupabaseService'
import { upsertMonthlyBudgetInList } from '../../lib/transactionEffects'
import { saveAdvice } from '../../lib/saveAdvice'
import type { BudgetActionTools } from './budgetActionTools'

/** Budgets du mois. Recréées à chaque rendu : elles lisent l'état affiché. */
export function createMonthlyBudgetActions({
  user,
  budgetOwnerId,
  setBudgetError,
  setMonthlyBudgets,
  fail,
}: BudgetActionTools) {
  async function addMonthlyBudget(budget: MonthlyBudget): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    try {
      const savedBudget = await saveMonthlyBudget(
        budgetOwnerId,
        budget.category,
        budget.limit,
        budget.month,
      )

      setMonthlyBudgets((currentBudgets) =>
        upsertMonthlyBudgetInList(currentBudgets, savedBudget),
      )

      return ''
    } catch (error) {
      console.error('Erreur lors de la création du budget Supabase :', error)
      return fail(
        `Impossible de créer ce budget. ${saveAdvice(error)}`,
      )
    }
  }

  /** Reprend des budgets dans un mois, sans changer ceux qui y sont déjà. */
  async function copyMonthlyBudgets(monthKey: string, budgets: MonthlyBudget[]): Promise<string> {
    if (!user) return ''

    setBudgetError('')

    try {
      const saved = await addMissingMonthlyBudgets(budgetOwnerId, monthKey, budgets)
      setMonthlyBudgets((current) => [
        ...saved,
        ...current.filter((budget) => budget.month !== monthKey),
      ])
      return ''
    } catch (error) {
      console.error('Erreur lors de la reprise des budgets :', error)
      return fail(`Impossible de reprendre ces budgets. ${saveAdvice(error)}`)
    }
  }

  async function updateMonthlyBudgetLimit(
    categoryId: BudgetCategoryId,
    limit: number,
    monthKey?: string,
  ): Promise<string> {
    if (!user || !monthKey) {
      setMonthlyBudgets((currentBudgets) =>
        currentBudgets.map((budget) => {
          const isSameCategory = budget.category === categoryId
          const isSameMonth = monthKey ? budget.month === monthKey : true

          if (!isSameCategory || !isSameMonth) {
            return budget
          }

          return {
            ...budget,
            limit,
          }
        }),
      )

      return ''
    }

    setBudgetError('')

    try {
      const savedBudget = await saveMonthlyBudget(
        budgetOwnerId,
        categoryId,
        limit,
        monthKey,
      )

      setMonthlyBudgets((currentBudgets) =>
        upsertMonthlyBudgetInList(currentBudgets, savedBudget),
      )

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la modification du budget Supabase :',
        error,
      )
      return fail(
        `Impossible de modifier ce budget. ${saveAdvice(error)}`,
      )
    }
  }

  /** Efface les budgets d'un seul mois : les autres mois ne bougent pas. */
  async function clearMonthlyBudgets(monthKey: string): Promise<string> {
    setBudgetError('')

    try {
      if (user) await removeMonthlyBudgetsForMonth(budgetOwnerId, monthKey)
      setMonthlyBudgets((current) => current.filter((budget) => budget.month !== monthKey))
      return ''
    } catch (error) {
      console.error('Erreur lors de la suppression des budgets du mois :', error)
      return fail(`Impossible de supprimer les budgets de ce mois. ${saveAdvice(error)}`)
    }
  }

  /** Efface un seul budget. Les dépenses de la catégorie ne changent pas. */
  async function deleteMonthlyBudget(categoryId: BudgetCategoryId, monthKey: string): Promise<string> {
    setBudgetError('')

    try {
      if (user) await removeMonthlyBudget(budgetOwnerId, categoryId, monthKey)
      setMonthlyBudgets((current) =>
        current.filter((budget) => budget.month !== monthKey || budget.category !== categoryId),
      )
      return ''
    } catch (error) {
      console.error('Erreur lors de la suppression du budget :', error)
      return fail(`Impossible de supprimer ce budget. ${saveAdvice(error)}`)
    }
  }

  return {
    addMonthlyBudget,
    updateMonthlyBudgetLimit,
    copyMonthlyBudgets,
    clearMonthlyBudgets,
    deleteMonthlyBudget,
  }
}
