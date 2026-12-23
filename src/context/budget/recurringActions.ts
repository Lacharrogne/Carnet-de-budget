import type { RecurringPayment } from '../../types/budget'
import {
  createRecurringPayment,
  editRecurringPayment,
  removeRecurringPayment,
} from '../../services/recurringPaymentsSupabaseService'
import { saveAdvice } from '../../lib/saveAdvice'
import { isClosed } from '../../lib/closedAccounts'
import type { BudgetActionTools } from './budgetActionTools'

/** Paiements et revenus récurrents. Recréées à chaque rendu : elles lisent l'état affiché. */
export function createRecurringActions({
  user,
  budgetOwnerId,
  setBudgetError,
  accounts,
  recurringPayments,
  setRecurringPayments,
  fail,
}: BudgetActionTools) {
  async function addRecurringPayment(payment: RecurringPayment): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    try {
      const createdPayment = await createRecurringPayment(budgetOwnerId, payment)

      setRecurringPayments((currentPayments) => [
        createdPayment,
        ...currentPayments,
      ])

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la création du paiement récurrent Supabase :',
        error,
      )
      return fail(
        `Impossible de créer ce paiement récurrent. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateRecurringPayment(updatedPayment: RecurringPayment): Promise<string> {
    setBudgetError('')

    try {
      const savedPayment = await editRecurringPayment(updatedPayment)

      setRecurringPayments((currentPayments) =>
        currentPayments.map((payment) => {
          if (payment.id !== savedPayment.id) {
            return payment
          }

          return savedPayment
        }),
      )

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la modification du paiement récurrent Supabase :',
        error,
      )
      return fail(
        `Impossible de modifier ce paiement récurrent. ${saveAdvice(error)}`,
      )
    }
  }

  async function toggleRecurringPayment(paymentId: string) {
    const paymentToToggle = recurringPayments.find((payment) => {
      return payment.id === paymentId
    })

    if (!paymentToToggle) {
      return
    }

    setBudgetError('')

    const itsAccount = accounts.find((account) => account.id === paymentToToggle.accountId)
    if (!paymentToToggle.isActive && itsAccount && isClosed(itsAccount)) {
      setBudgetError(`Le compte « ${itsAccount.name} » est clôturé. Modifiez d’abord le compte de « ${paymentToToggle.title} ».`)
      return
    }

    try {
      const savedPayment = await editRecurringPayment({
        ...paymentToToggle,
        isActive: !paymentToToggle.isActive,
      })

      setRecurringPayments((currentPayments) =>
        currentPayments.map((payment) => {
          if (payment.id !== savedPayment.id) {
            return payment
          }

          return savedPayment
        }),
      )
    } catch (error) {
      console.error(
        'Erreur lors de l’activation du paiement récurrent Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de changer l’état de ce paiement. ${saveAdvice(error)}`,
      )
    }
  }

  async function deleteRecurringPayment(paymentId: string) {
    setBudgetError('')

    try {
      await removeRecurringPayment(paymentId)

      setRecurringPayments((currentPayments) =>
        currentPayments.filter((payment) => payment.id !== paymentId),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la suppression du paiement récurrent Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de supprimer ce paiement récurrent. ${saveAdvice(error)}`,
      )
    }
  }

  return {
    addRecurringPayment,
    updateRecurringPayment,
    toggleRecurringPayment,
    deleteRecurringPayment,
  }
}
