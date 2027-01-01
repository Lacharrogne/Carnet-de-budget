import { amountText } from '../../lib/amounts'
import { chooseAccounts } from '../../lib/accountChoice'
import { getDuePayments, getNextDueDate, toDateKey } from '../../lib/recurringDue'
import { isMonthly } from '../../lib/recurringFrequency'
import type {
  Account,
  BudgetCategoryId,
  RecurringFrequency,
  RecurringPayment,
  RecurringType,
  Transaction,
} from '../../types/budget'

export type RecurringPaymentFormValues = {
  title: string
  amount: string
  frequency: RecurringFrequency
  dayOfMonth: string
  /** Au-delà du mensuel : prochaine échéance, AAAA-MM-JJ. */
  nextDueDate: string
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
  frequency: 'monthly',
  dayOfMonth: '1',
  nextDueDate: '',
  category: 'subscriptions',
  accountId: '',
  type: 'expense',
}

export function createRecurringPaymentId() {
  return `recurring-payment-${Date.now()}`
}

/** Échéance à montrer dans le formulaire : celle qui attend d'être confirmée, sinon la prochaine. */
export function getOpenDueDate(payment: RecurringPayment, transactions: Transaction[], today = toDateKey(new Date())) {
  return getDuePayments([payment], transactions, today)[0]?.dueDate ?? getNextDueDate(payment, transactions, today) ?? ''
}

export function getRecurringPaymentFormValues(
  payment: RecurringPayment,
  transactions: Transaction[],
): RecurringPaymentFormValues {
  return {
    title: payment.title,
    amount: amountText(payment.amount),
    frequency: payment.frequency ?? 'monthly',
    dayOfMonth: String(payment.dayOfMonth),
    nextDueDate: isMonthly(payment) ? '' : getOpenDueDate(payment, transactions),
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
  const next = getNextDueDate(payment, transactions, today) ?? today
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

  // « Dans 213 jours » ne dit rien : une échéance lointaine s'écrit en date.
  if (daysBeforePayment > 31 && !isMonthly(payment)) {
    const date = new Date()
    date.setDate(date.getDate() + daysBeforePayment)
    return `Le ${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(date).replace(/^1 /, '1er ')}`
  }

  return `Dans ${daysBeforePayment} jours`
}

/** « Le 5 du mois », « Tous les ans, le 14 mars ». */
export function getRhythmLabel(payment: RecurringPayment) {
  const day = payment.dayOfMonth === 1 ? '1er' : payment.dayOfMonth
  if (isMonthly(payment)) return `Le ${day} du mois`
  if (payment.frequency === 'quarterly') return `Tous les 3 mois, le ${day}`
  if (payment.frequency === 'semiannual') return `Tous les 6 mois, le ${day}`
  const month = new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(new Date(`${payment.firstDueDate}T12:00:00`))
  return `Tous les ans, le ${day} ${month}`
}
