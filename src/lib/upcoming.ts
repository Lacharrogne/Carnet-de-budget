import type { RecurringPayment, Transaction } from '../types/budget'
import { dueDateIn, isHandledIn, toDateKey } from './recurringDue'

/** « Prochains mouvements » du calendrier : les 30 jours qui suivent aujourd'hui. */
export const UPCOMING_DAYS = 30

export type Upcoming = {
  /** Mouvements déjà notés, datés après aujourd'hui. */
  movements: Transaction[]
  dues: { payment: RecurringPayment; dueDate: string }[]
}

/**
 * Ce qui vient après aujourd'hui, quel que soit le mois affiché. Une échéance du
 * jour n'y est pas : elle est déjà demandée par « À confirmer ».
 * `allTransactions` : sans filtre par titulaire, pour reconnaître les échéances notées.
 */
export function getUpcoming(
  payments: RecurringPayment[],
  transactions: Transaction[],
  today: string,
  allTransactions = transactions,
): Upcoming {
  const [year, month, day] = today.split('-').map(Number)
  const last = toDateKey(new Date(year, month - 1, day + UPCOMING_DAYS))
  const isUpcoming = (date: string) => date > today && date <= last

  // Du 31 janvier au 2 mars : trois mois peuvent être touchés.
  const months = [0, 1, 2].map((delta) => toDateKey(new Date(year, month - 1 + delta, 1)))
  return {
    movements: transactions.filter(({ date }) => isUpcoming(date.slice(0, 10))),
    dues: payments
      .filter(({ isActive }) => isActive)
      .flatMap((payment) =>
        months
          .filter((monthKey) => !isHandledIn(payment, monthKey, allTransactions))
          .flatMap((monthKey) => {
            const dueDate = dueDateIn(payment, monthKey)
            return dueDate === null ? [] : [{ payment, dueDate }]
          }),
      )
      .filter(({ dueDate }) => isUpcoming(dueDate)),
  }
}
