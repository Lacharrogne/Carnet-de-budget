import { type ReactNode } from 'react'
import { getAdjacentMonthKey } from '../../services/budgetStatsService'
import type { Transaction } from '../../types/budget'

export type StatVariant = 'emerald' | 'blue' | 'rose' | 'amber' | 'violet'

export type Insight = {
  title: string
  value: string
  description: string
  icon: ReactNode
  variant: StatVariant
}

export function getPercentage(value: number, total: number) {
  if (total <= 0) {
    return 0
  }

  return Math.round((value / total) * 100)
}

export function getBarWidth(value: number, total: number) {
  const percentage = getPercentage(value, total)

  if (value <= 0) {
    return 0
  }

  return Math.min(Math.max(percentage, 4), 100)
}

export function getPreviousMonthKey(monthKey: string) {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, month - 2, 1)

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0',
  )}`
}

export function getTransactionDateLabel(date: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'long',
  }).format(new Date(`${date}T12:00:00`))
}

export type MonthlyPoint = {
  key: string
  label: string
  income: number
  expenses: number
}

export function getMonthShortLabel(monthKey: string) {
  const [year, month] = monthKey.split('-').map(Number)

  return new Intl.DateTimeFormat('fr-FR', { month: 'short' })
    .format(new Date(year, month - 1, 1))
    .replace('.', '')
}

/** Série revenus/dépenses des `count` derniers mois jusqu'à `endMonthKey`. */
export function getMonthlySeries(
  transactions: Transaction[],
  endMonthKey: string,
  count = 6,
): MonthlyPoint[] {
  const points: MonthlyPoint[] = []

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const key = getAdjacentMonthKey(endMonthKey, -offset)
    const monthTransactions = transactions.filter((transaction) =>
      transaction.date.startsWith(key),
    )

    const income = monthTransactions
      .filter((transaction) => transaction.type === 'income')
      .reduce((total, transaction) => total + transaction.amount, 0)

    const expenses = monthTransactions
      .filter((transaction) => transaction.type === 'expense')
      .reduce((total, transaction) => total + transaction.amount, 0)

    points.push({ key, label: getMonthShortLabel(key), income, expenses })
  }

  return points
}

export function getEvolutionLabel(currentValue: number, previousValue: number) {
  if (previousValue <= 0 && currentValue <= 0) {
    return 'Aucune donnée le mois précédent'
  }

  if (previousValue <= 0) {
    return 'Nouvelle donnée ce mois-ci'
  }

  const difference = currentValue - previousValue
  const percentage = Math.round((difference / previousValue) * 100)

  if (difference === 0) {
    return 'Stable par rapport au mois précédent'
  }

  return `${difference > 0 ? '+' : ''}${percentage}\u00a0% par rapport au mois précédent`
}
