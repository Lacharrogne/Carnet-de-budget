import { isSetAside, isSetAsideCategory, movementLabel } from '../../lib/spending'
import { budgetCategories } from '../../data/budgetCategories'
import type {
  BudgetCategoryId,
  RecurringPayment,
  Transaction,
  TransactionType,
} from '../../types/budget'
import { formatCurrency, formatOutflow } from '../../utils/formatCurrency'

export type CalendarDay = {
  date: Date
  dateKey: string
  dayNumber: number
  isCurrentMonth: boolean
  isToday: boolean
  transactions: Transaction[]
  recurringPayments: RecurringPayment[]
}

export type CalendarItem = {
  id: string
  title: string
  amount: number
  type: TransactionType
  dateKey: string
  category: BudgetCategoryId
  label: string
  isRecurring: boolean
  /** Argent mis de côté ou repris : ni dépense, ni revenu. */
  isSetAside: boolean
}

export const weekDays = ['LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM', 'DIM']

export function getDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export function getTodayKey() {
  return getDateKey(new Date())
}

export function getMonthKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')

  return `${year}-${month}`
}

export function getMonthLabel(date: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function getDateLabel(dateKey: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${dateKey}T12:00:00`))
}

export function getShortDateLabel(dateKey: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${dateKey}T12:00:00`))
}

export function getDaysInMonth(monthDate: Date) {
  return new Date(
    monthDate.getFullYear(),
    monthDate.getMonth() + 1,
    0,
  ).getDate()
}

export function getRecurringPaymentDateKey(
  monthDate: Date,
  payment: RecurringPayment,
) {
  const year = monthDate.getFullYear()
  const month = monthDate.getMonth()
  const day = Math.min(payment.dayOfMonth, getDaysInMonth(monthDate))

  return getDateKey(new Date(year, month, day))
}

export function getCalendarDays(
  monthDate: Date,
  transactions: Transaction[],
  recurringPayments: RecurringPayment[],
) {
  const year = monthDate.getFullYear()
  const month = monthDate.getMonth()

  const firstDayOfMonth = new Date(year, month, 1)
  const firstDayIndex = (firstDayOfMonth.getDay() + 6) % 7

  const calendarStart = new Date(firstDayOfMonth)
  calendarStart.setDate(firstDayOfMonth.getDate() - firstDayIndex)

  const todayKey = getTodayKey()

  return Array.from({ length: 42 }, (_, index) => {
    const currentDate = new Date(calendarStart)
    currentDate.setDate(calendarStart.getDate() + index)

    const dateKey = getDateKey(currentDate)
    const isCurrentMonth = currentDate.getMonth() === month

    const dayTransactions = transactions.filter((transaction) => {
      return transaction.date === dateKey
    })

    const dayRecurringPayments = isCurrentMonth
      ? recurringPayments.filter((payment) => {
          return getRecurringPaymentDateKey(monthDate, payment) === dateKey
        })
      : []

    return {
      date: currentDate,
      dateKey,
      dayNumber: currentDate.getDate(),
      isCurrentMonth,
      isToday: dateKey === todayKey,
      transactions: dayTransactions,
      recurringPayments: dayRecurringPayments,
    }
  })
}

export function getCategoryById(categoryId: BudgetCategoryId) {
  return (
    budgetCategories.find((category) => category.id === categoryId) ?? {
      id: categoryId,
      name: 'Autre',
      description: 'Mouvement non classé',
      emoji: '📌',
      colorClass: 'border-stone-100 bg-stone-50 text-slate-700',
    }
  )
}

export function getAmountLabel(item: CalendarItem) {
  if (item.type === 'income') {
    return `+${formatCurrency(item.amount)}`
  }

  if (item.type === 'expense') {
    return formatOutflow(item.amount)
  }

  return `↔ ${formatCurrency(item.amount)}`
}

export function getAmountColorClass({ type, isSetAside }: Pick<CalendarItem, 'type' | 'isSetAside'>) {
  if (isSetAside) {
    return 'text-violet-700'
  }

  if (type === 'income') {
    return 'text-emerald-700'
  }

  if (type === 'expense') {
    return 'text-rose-700'
  }

  return 'text-blue-700'
}

export function createTransactionCalendarItem(transaction: Transaction): CalendarItem {
  return {
    id: `transaction-${transaction.id}`,
    title: transaction.title,
    amount: transaction.amount,
    dateKey: transaction.date,
    category: transaction.category,
    type: transaction.type,
    label: movementLabel(transaction),
    isRecurring: transaction.isRecurring ?? false,
    isSetAside: isSetAside(transaction),
  }
}

export function createRecurringPaymentCalendarItem(
  payment: RecurringPayment,
  monthDate: Date,
): CalendarItem {
  const dateKey = getRecurringPaymentDateKey(monthDate, payment)
  const isIncome = payment.type === 'income'
  const isSaved = !isIncome && isSetAsideCategory(payment.category)

  return {
    id: `recurring-${payment.id}-${dateKey}`,
    title: payment.title,
    amount: payment.amount,
    dateKey,
    category: payment.category,
    type: isIncome ? 'income' : 'expense',
    label: isIncome ? 'Revenu fixe' : isSaved ? 'Épargne prévue' : 'Charge fixe',
    isRecurring: true,
    isSetAside: isSaved,
  }
}
