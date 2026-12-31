import { chooseAccounts } from '../../lib/accountChoice'
import { dueDateIn, isHandledIn, toDateKey } from '../../lib/recurringDue'
import type {
  Account,
  BudgetCategoryId,
  RecurringPayment,
  RecurringType,
  Transaction,
} from '../../types/budget'

export type RecurringPaymentFormValues = {
  title: string
  amount: string
  dayOfMonth: string
  category: BudgetCategoryId
  accountId: string
  type: RecurringType
}

export const RECURRING_DRAFT_KEY = 'budget-recurring-draft'

export function recurringDraftHasContent(
  values: RecurringPaymentFormValues,
): boolean {
  return Boolean(values.title.trim() || values.amount.trim())
}

export const defaultRecurringPaymentFormValues: RecurringPaymentFormValues = {
  title: '',
  amount: '',
  dayOfMonth: '1',
  category: 'subscriptions',
  accountId: '',
  type: 'expense',
}

export function createRecurringPaymentId() {
  return `recurring-payment-${Date.now()}`
}

export function getRecurringPaymentFormValues(
  payment: RecurringPayment,
): RecurringPaymentFormValues {
  return {
    title: payment.title,
    amount: String(payment.amount),
    dayOfMonth: String(payment.dayOfMonth),
    category: payment.category,
    accountId: payment.accountId,
    type: payment.type,
  }
}

export const recurringUse = (type: RecurringType) => (type === 'income' ? 'recurringIncome' : 'recurringExpense')

/** Ajoute le compte proposé tant qu'aucun n'est choisi. */
export function normalizeFormValues(
  values: RecurringPaymentFormValues,
  accounts: Account[],
  payments: RecurringPayment[],
): RecurringPaymentFormValues {
  if (values.accountId || accounts.length === 0) {
    return values
  }

  return { ...values, accountId: chooseAccounts(recurringUse(values.type), accounts, { payments }).accountId }
}

export { parseAmount } from '../../lib/amounts'

export function getLastDayOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
}

export function getSafeDayOfMonth(dayOfMonth: number, date: Date) {
  return Math.min(dayOfMonth, getLastDayOfMonth(date))
}

/**
 * Jours avant le prochain passage ; un « 31 » tombe le dernier jour des mois courts.
 * Une échéance déjà notée ou passée (« C'est passé ») laisse la place à la suivante.
 */
export function getDaysBeforePayment(
  payment: RecurringPayment,
  transactions: Transaction[] = [],
  now = new Date(),
) {
  const today = toDateKey(now)
  const dueDates = Array.from({ length: 13 }, (_, index) =>
    toDateKey(new Date(now.getFullYear(), now.getMonth() + index, 1)),
  )
    .filter((month) => !isHandledIn(payment, month, transactions))
    .map((month) => dueDateIn(payment, month))
  const next = dueDates.find((date) => date >= today) ?? today
  return Math.round((Date.parse(next) - Date.parse(today)) / 86_400_000)
}

export function getNextPaymentLabel(payment: RecurringPayment, transactions: Transaction[] = []) {
  const daysBeforePayment = getDaysBeforePayment(payment, transactions)

  if (daysBeforePayment === 0) {
    return 'Aujourd’hui'
  }

  if (daysBeforePayment === 1) {
    return 'Demain'
  }

  return `Dans ${daysBeforePayment} jours`
}
