import { type ReactNode } from 'react'
import { AlertTriangle, Lightbulb, Sparkles } from 'lucide-react'
import { type EndOfMonthForecast } from '../../services/budgetStatsService'
import { type FinancialTip } from '../../services/financialTipsService'
import type { Transaction } from '../../types/budget'

export type StatVariant = 'emerald' | 'blue' | 'rose' | 'amber' | 'violet'

export type SetupStep = {
  title: string
  description: string
  href: string
  cta: string
  isCompleted: boolean
  icon: ReactNode
  variant: StatVariant
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'long',
  }).format(new Date(`${date}T12:00:00`))
}

export function getDaysBeforePayment(dayOfMonth: number) {
  const today = new Date()
  const currentDay = today.getDate()

  if (dayOfMonth >= currentDay) {
    return dayOfMonth - currentDay
  }

  const lastDayOfCurrentMonth = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0,
  ).getDate()

  return lastDayOfCurrentMonth - currentDay + dayOfMonth
}

export function getNextPaymentLabel(dayOfMonth: number) {
  const daysBeforePayment = getDaysBeforePayment(dayOfMonth)

  if (daysBeforePayment === 0) {
    return 'Aujourd’hui'
  }

  return `Dans ${daysBeforePayment} jour${daysBeforePayment > 1 ? 's' : ''}`
}

export function getProgress(currentAmount: number, targetAmount: number) {
  if (targetAmount <= 0) {
    return 0
  }

  return Math.min(Math.round((currentAmount / targetAmount) * 100), 100)
}

export function getTransactionDateValue(transaction: Transaction) {
  return new Date(`${transaction.date}T12:00:00`).getTime()
}

export type HealthTier = 'confortable' | 'equilibre' | 'attention' | 'tension'

export type FinancialHealth = {
  score: number
  tier: HealthTier
  label: string
  message: string
  savingsRate: number
}

export function getFinancialHealth({
  monthlyIncome,
  monthlyBalance,
  alertCount,
  budgetCount,
}: {
  monthlyIncome: number
  monthlyBalance: number
  alertCount: number
  budgetCount: number
}): FinancialHealth | null {
  // Sans revenu déclaré ce mois-ci, on ne juge pas : le score n'aurait pas de sens.
  if (monthlyIncome <= 0) {
    return null
  }

  const savingsRate = monthlyBalance / monthlyIncome

  // 0 % d'épargne → 50, +25 % d'épargne → 100, déficit → tend vers 0.
  let score = 50 + savingsRate * 200

  // Les budgets en alerte pèsent un peu sur la note, sans la faire plonger.
  if (budgetCount > 0) {
    score -= (alertCount / budgetCount) * 15
  }

  score = Math.max(0, Math.min(100, Math.round(score)))

  let tier: HealthTier = 'tension'

  if (score >= 78) {
    tier = 'confortable'
  } else if (score >= 58) {
    tier = 'equilibre'
  } else if (score >= 40) {
    tier = 'attention'
  }

  const ratePercent = Math.round(savingsRate * 100)

  const tierContent: Record<HealthTier, { label: string; message: string }> = {
    confortable: {
      label: 'Mois confortable',
      message:
        ratePercent > 0
          ? `Vous mettez de côté environ ${ratePercent}\u00a0% de vos revenus. Belle marge, vous gardez le contrôle.`
          : 'Vos finances sont bien tenues ce mois-ci. Vous gardez le contrôle.',
    },
    equilibre: {
      label: 'Budget équilibré',
      message:
        'Vos dépenses restent sous vos revenus. Un mois sain, avec encore un peu de marge.',
    },
    attention: {
      label: 'À surveiller',
      message:
        'Votre mois est juste. Quelques ajustements suffiraient à retrouver de la marge.',
    },
    tension: {
      label: 'Mois en tension',
      message:
        'Vos dépenses dépassent vos revenus ce mois-ci. Pas de panique : on regarde où agir en priorité.',
    },
  }

  return {
    score,
    tier,
    savingsRate,
    label: tierContent[tier].label,
    message: tierContent[tier].message,
  }
}

export const healthTierStyles: Record<
  HealthTier,
  { ring: string; track: string; bar: string; chip: string; dot: string }
> = {
  confortable: {
    ring: 'text-emerald-700',
    track: 'text-emerald-100',
    bar: 'bg-emerald-500',
    chip: 'bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-500',
  },
  equilibre: {
    ring: 'text-teal-500',
    track: 'text-teal-100',
    bar: 'bg-teal-500',
    chip: 'bg-teal-50 text-teal-800',
    dot: 'bg-teal-500',
  },
  attention: {
    ring: 'text-amber-500',
    track: 'text-amber-100',
    bar: 'bg-amber-500',
    chip: 'bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  tension: {
    ring: 'text-rose-500',
    track: 'text-rose-100',
    bar: 'bg-rose-500',
    chip: 'bg-rose-50 text-rose-800',
    dot: 'bg-rose-500',
  },
}

export const forecastToneStyles: Record<
  EndOfMonthForecast['tone'],
  { panel: string; chip: string; dot: string; amount: string; bar: string }
> = {
  serein: {
    panel: 'border-emerald-100 bg-emerald-50',
    chip: 'bg-emerald-100 text-emerald-800',
    dot: 'bg-emerald-500',
    amount: 'text-emerald-900',
    bar: 'bg-emerald-500',
  },
  juste: {
    panel: 'border-amber-100 bg-amber-50',
    chip: 'bg-amber-100 text-amber-800',
    dot: 'bg-amber-500',
    amount: 'text-amber-900',
    bar: 'bg-amber-500',
  },
  risque: {
    panel: 'border-rose-100 bg-rose-50',
    chip: 'bg-rose-100 text-rose-800',
    dot: 'bg-rose-500',
    amount: 'text-rose-900',
    bar: 'bg-rose-500',
  },
}

export const tipToneStyles: Record<
  FinancialTip['tone'],
  { card: string; icon: string; link: string; Icon: typeof Lightbulb }
> = {
  positive: {
    card: 'border-emerald-100 bg-emerald-50',
    icon: 'bg-emerald-100 text-emerald-700',
    link: 'text-emerald-800 hover:text-emerald-950',
    Icon: Sparkles,
  },
  info: {
    card: 'border-blue-100 bg-blue-50',
    icon: 'bg-blue-100 text-blue-700',
    link: 'text-blue-800 hover:text-blue-950',
    Icon: Lightbulb,
  },
  warning: {
    card: 'border-amber-100 bg-amber-50',
    icon: 'bg-amber-100 text-amber-700',
    link: 'text-amber-900 hover:text-amber-950',
    Icon: AlertTriangle,
  },
}
