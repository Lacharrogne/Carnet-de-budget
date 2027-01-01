import type { RecurringPayment, Transaction } from '../types/budget'
import { getNextDueDate, toDateKey } from './recurringDue'
import { isMonthly } from './recurringFrequency'
import { daysBetween, relativeDayLabel, type Reminder } from './reminders'

/** Horizon des rappels : ce qui tombe aujourd'hui et dans les 3 jours. */
export const BUDGET_REMINDER_HORIZON_DAYS = 3
/** Une charge non mensuelle est aussi annoncée 30 jours avant, puis 7 jours avant. */
export const EARLY_REMINDER_DAYS = [7, 30]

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

const longDay = (dateKey: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
    .format(new Date(`${dateKey}T12:00:00`))
    .replace(/^1 /, '1er ')

/**
 * Faut-il l'annoncer à l'avance aujourd'hui ? Une fois à partir de 30 jours, une
 * fois à partir de 7 : si le carnet n'a pas été ouvert le jour exact, le rappel
 * attend la prochaine ouverture. `lastShownDay` : dernier jour où Chloé a parlé.
 */
export function isEarlyReminderDay(days: number, today: string, lastShownDay: string | null): boolean {
  const step = EARLY_REMINDER_DAYS.find((limit) => days <= limit)
  if (step === undefined) return false
  return lastShownDay === null || daysBetween(lastShownDay, today) > step - days
}

/**
 * Rappels du budget : charges fixes prélevées et revenus attendus dans les
 * prochains jours, les plus proches d'abord (les sorties avant les entrées). Les
 * annonces à l'avance passent devant : elles ne reviennent pas le lendemain.
 */
export function buildBudgetReminders(
  recurringPayments: RecurringPayment[],
  today: Date,
  formatAmount: (amount: number) => string,
  { lastShownDay = null, transactions = [] }: { lastShownDay?: string | null; transactions?: Transaction[] } = {},
): Reminder[] {
  const todayKey = toDateKey(today)
  return recurringPayments
    .filter((payment) => payment.isActive)
    .flatMap((payment) => {
      if (isMonthly(payment)) {
        const days = daysUntilDayOfMonth(payment.dayOfMonth, today)
        return days <= BUDGET_REMINDER_HORIZON_DAYS ? [{ payment, days, early: '' }] : []
      }
      const dueDate = getNextDueDate(payment, transactions, todayKey)
      if (dueDate === null) return []
      const days = daysBetween(todayKey, dueDate)
      if (days <= BUDGET_REMINDER_HORIZON_DAYS) return [{ payment, days, early: '' }]
      return isEarlyReminderDay(days, todayKey, lastShownDay) ? [{ payment, days, early: `, le ${longDay(dueDate)}` }] : []
    })
    .sort(
      (a, b) =>
        Number(b.early !== '') - Number(a.early !== '') ||
        a.days - b.days ||
        Number(a.payment.type === 'income') - Number(b.payment.type === 'income'),
    )
    .map(({ payment, days, early }) => {
      const amount = formatAmount(Math.abs(payment.amount))
      const when = relativeDayLabel(days) + early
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
