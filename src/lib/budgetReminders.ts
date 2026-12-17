import type { RecurringPayment } from '../types/budget'
import { relativeDayLabel, type Reminder } from './reminders'

/** Horizon des rappels : ce qui tombe aujourd'hui et dans les 3 jours. */
export const BUDGET_REMINDER_HORIZON_DAYS = 3

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

/**
 * Jours avant la prochaine échéance d'une charge mensuelle (0 = aujourd'hui).
 * Un « 31 » tombe le dernier jour des mois plus courts.
 */
export function daysUntilDayOfMonth(dayOfMonth: number, today: Date): number {
  const year = today.getFullYear()
  const month = today.getMonth()
  const thisMonthDay = Math.min(dayOfMonth, daysInMonth(year, month))
  if (thisMonthDay >= today.getDate()) return thisMonthDay - today.getDate()

  const nextMonthDay = Math.min(dayOfMonth, daysInMonth(year, month + 1))
  return daysInMonth(year, month) - today.getDate() + nextMonthDay
}

/**
 * Rappels du budget : charges fixes prélevées et revenus attendus dans les
 * prochains jours, les plus proches d'abord (les sorties avant les entrées).
 */
export function buildBudgetReminders(
  recurringPayments: RecurringPayment[],
  today: Date,
  formatAmount: (amount: number) => string,
  horizonDays = BUDGET_REMINDER_HORIZON_DAYS,
): Reminder[] {
  return recurringPayments
    .filter((payment) => payment.isActive)
    .map((payment) => ({ payment, days: daysUntilDayOfMonth(payment.dayOfMonth, today) }))
    .filter(({ days }) => days <= horizonDays)
    .sort(
      (a, b) =>
        a.days - b.days ||
        Number(a.payment.type === 'income') - Number(b.payment.type === 'income'),
    )
    .map(({ payment, days }) => {
      const amount = formatAmount(Math.abs(payment.amount))
      const when = relativeDayLabel(days)
      return payment.type === 'income'
        ? {
            id: `income-${payment.id}`,
            emoji: '💶',
            text: `${payment.title} : ${amount} attendu ${when}`,
            to: '/recurrents',
          }
        : {
            id: `expense-${payment.id}`,
            emoji: '📅',
            text: `${payment.title} : ${amount} prélevé ${when}`,
            to: '/recurrents',
          }
    })
}
