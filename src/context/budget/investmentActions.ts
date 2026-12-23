import type { Investment } from '../../types/investment'
import {
  createInvestment,
  editInvestment,
  removeInvestment,
} from '../../services/investmentsSupabaseService'
import { saveAdvice } from '../../lib/saveAdvice'
import type { BudgetActionTools } from './budgetActionTools'

/** Placements. Recréées à chaque rendu : elles lisent l'état affiché. */
export function createInvestmentActions({
  user,
  budgetOwnerId,
  setBudgetError,
  investments,
  setInvestments,
  fail,
}: BudgetActionTools) {
  async function addInvestment(investment: Investment): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    try {
      const createdInvestment = await createInvestment(budgetOwnerId, investment)

      setInvestments((currentInvestments) => [
        createdInvestment,
        ...currentInvestments,
      ])

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la création de l’investissement Supabase :',
        error,
      )
      return fail(
        `Impossible de créer cet investissement. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateInvestment(updatedInvestment: Investment): Promise<string> {
    setBudgetError('')

    try {
      const savedInvestment = await editInvestment(updatedInvestment)

      setInvestments((currentInvestments) =>
        currentInvestments.map((investment) => {
          if (investment.id !== savedInvestment.id) {
            return investment
          }

          return savedInvestment
        }),
      )

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la modification de l’investissement Supabase :',
        error,
      )
      return fail(
        `Impossible de modifier cet investissement. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateInvestmentCurrentValue(
    investmentId: string,
    currentValue: number,
  ) {
    const investmentToUpdate = investments.find((investment) => {
      return investment.id === investmentId
    })

    if (!investmentToUpdate) {
      return
    }

    setBudgetError('')

    try {
      const savedInvestment = await editInvestment({
        ...investmentToUpdate,
        currentValue,
      })

      setInvestments((currentInvestments) =>
        currentInvestments.map((investment) => {
          if (investment.id !== savedInvestment.id) {
            return investment
          }

          return savedInvestment
        }),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la mise à jour de l’investissement Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de mettre à jour cet investissement. ${saveAdvice(error)}`,
      )
    }
  }

  async function deleteInvestment(investmentId: string) {
    setBudgetError('')

    try {
      await removeInvestment(investmentId)

      setInvestments((currentInvestments) =>
        currentInvestments.filter((investment) => {
          return investment.id !== investmentId
        }),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la suppression de l’investissement Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de supprimer cet investissement. ${saveAdvice(error)}`,
      )
    }
  }

  return {
    addInvestment,
    updateInvestment,
    updateInvestmentCurrentValue,
    deleteInvestment,
  }
}
