import type { RecurringPayment } from '../../types/budget'
import {
  createRecurringPayment,
  editRecurringPayment,
  removeRecurringPayment,
  settleRecurringPayment,
} from '../../services/recurringPaymentsSupabaseService'
import { saveAdvice } from '../../lib/saveAdvice'
import { isClosed } from '../../lib/closedAccounts'
import { isMonthly } from '../../lib/recurringFrequency'
import { buildDueMovement, dayBefore, monthEnd, toDateKey } from '../../lib/recurringDue'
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
  addMovement,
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
      const previous = recurringPayments.find((payment) => payment.id === updatedPayment.id)
      const yesterday = dayBefore(toDateKey(new Date()))
      if (previous && !isMonthly(previous) && isMonthly(updatedPayment) && (previous.settledUntil ?? yesterday) < yesterday) {
        // D'annuelle à mensuelle : les mois déjà écoulés ne sont pas à rattraper.
        await settleRecurringPayment(previous.id, yesterday)
      }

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
      const yesterday = dayBefore(toDateKey(new Date()))
      if (!paymentToToggle.isActive && (paymentToToggle.settledUntil ?? yesterday) < yesterday) {
        // Les mois passés en pause ne sont pas à rattraper.
        await settleRecurringPayment(paymentToToggle.id, yesterday)
      }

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

  function showSettled(paymentId: string, until: string) {
    setRecurringPayments((currentPayments) =>
      currentPayments.map((payment) =>
        payment.id === paymentId && (payment.settledUntil ?? until) < until
          ? { ...payment, settledUntil: until }
          : payment,
      ),
    )
  }

  /** « C'est passé » : note le mouvement de l'échéance, puis la marque réglée. */
  async function confirmRecurringPayment(
    paymentId: string,
    dueDate: string,
    changes: { amount?: number; date?: string } = {},
  ): Promise<string> {
    const payment = recurringPayments.find((item) => item.id === paymentId)
    if (!user || !payment) return ''

    setBudgetError('')

    const itsAccount = accounts.find((account) => account.id === payment.accountId)
    if (!itsAccount || isClosed(itsAccount)) {
      return fail(`Le compte de « ${payment.title} » est clôturé. Choisissez-en un autre dans la charge fixe.`)
    }

    const problem = await addMovement(buildDueMovement(payment, dueDate, changes))
    if (problem) return problem

    // Tout le mois : changer le jour de la charge ne la fera pas redemander.
    const until = monthEnd(dueDate)
    showSettled(paymentId, until)
    // Sans réseau, le mouvement suffit à reconnaître l'échéance.
    settleRecurringPayment(paymentId, until).catch((error) =>
      console.warn('Échéance notée, mais pas marquée réglée :', error),
    )
    return ''
  }

  /** « Pas ce mois-ci », ou déjà noté autrement : ne plus demander cette échéance. */
  async function skipRecurringPayment(paymentId: string, dueDate: string): Promise<string> {
    if (!user) return ''

    setBudgetError('')

    try {
      await settleRecurringPayment(paymentId, monthEnd(dueDate))
      showSettled(paymentId, monthEnd(dueDate))
      return ''
    } catch (error) {
      console.error('Erreur lors du passage d’une échéance :', error)
      return fail(`Impossible de passer cette échéance. ${saveAdvice(error)}`)
    }
  }

  return {
    confirmRecurringPayment,
    skipRecurringPayment,
    addRecurringPayment,
    updateRecurringPayment,
    toggleRecurringPayment,
    deleteRecurringPayment,
  }
}
