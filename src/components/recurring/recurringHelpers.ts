import { budgetCategories } from '../../data/budgetCategories'
import type {
  Account,
  BudgetCategoryId,
  RecurringPayment,
  RecurringType,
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

export const recurringCategoryOptions = budgetCategories.filter((category) => {
  return category.id !== 'transfer'
})

export const defaultRecurringPaymentFormValues: RecurringPaymentFormValues = {
  title: '',
  amount: '',
  dayOfMonth: '1',
  category: recurringCategoryOptions[0].id,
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

export function getDefaultFormValues(accounts: Account[]): RecurringPaymentFormValues {
  return {
    ...defaultRecurringPaymentFormValues,
    accountId: accounts[0]?.id ?? '',
  }
}

export function normalizeFormValues(
  values: RecurringPaymentFormValues,
  accounts: Account[],
) {
  if (values.accountId || accounts.length === 0) {
    return values
  }

  return getDefaultFormValues(accounts)
}

export function parseAmount(value: string) {
  const normalizedValue = value.trim().replace(',', '.')

  if (!normalizedValue) {
    return 0
  }

  return Number(normalizedValue)
}

export function getLastDayOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
}

export function getSafeDayOfMonth(dayOfMonth: number, date: Date) {
  return Math.min(dayOfMonth, getLastDayOfMonth(date))
}

export function getDaysBeforePayment(dayOfMonth: number) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const safeDayThisMonth = getSafeDayOfMonth(dayOfMonth, today)
  const nextPaymentDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    safeDayThisMonth,
  )

  if (nextPaymentDate < today) {
    const nextMonthDate = new Date(today.getFullYear(), today.getMonth() + 1, 1)
    const safeDayNextMonth = getSafeDayOfMonth(dayOfMonth, nextMonthDate)

    nextPaymentDate.setFullYear(nextMonthDate.getFullYear())
    nextPaymentDate.setMonth(nextMonthDate.getMonth())
    nextPaymentDate.setDate(safeDayNextMonth)
  }

  const differenceInMilliseconds = nextPaymentDate.getTime() - today.getTime()

  return Math.round(differenceInMilliseconds / (1000 * 60 * 60 * 24))
}

export function getNextPaymentLabel(dayOfMonth: number) {
  const daysBeforePayment = getDaysBeforePayment(dayOfMonth)

  if (daysBeforePayment === 0) {
    return 'Aujourd’hui'
  }

  if (daysBeforePayment === 1) {
    return 'Demain'
  }

  return `Dans ${daysBeforePayment} jours`
}
