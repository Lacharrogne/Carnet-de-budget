import { amountText } from '../../lib/amounts'
import type { Investment,InvestmentType } from '../../types/investment'

export type InvestmentFormValues = {
  title: string
  emoji: string
  type: InvestmentType
  platform: string
  investedAmount: string
  currentValue: string
  note: string
}

export const INVESTMENT_DRAFT_KEY = 'budget-investment-draft'

export function investmentDraftHasContent(values: InvestmentFormValues): boolean {
  return Boolean(
    values.title.trim() ||
      values.platform.trim() ||
      values.investedAmount.trim() ||
      values.currentValue.trim() ||
      values.note.trim(),
  )
}

export const defaultInvestmentFormValues: InvestmentFormValues = {
  title: '',
  emoji: '📈',
  type: 'etf',
  platform: '',
  investedAmount: '',
  currentValue: '',
  note: '',
}

export function createInvestmentId() {
  return `investment-${Date.now()}`
}

export function getInvestmentFormValues(investment: Investment): InvestmentFormValues {
  return {
    title: investment.title,
    emoji: investment.emoji,
    type: investment.type,
    platform: investment.platform,
    investedAmount: amountText(investment.investedAmount),
    currentValue: amountText(investment.currentValue),
    note: investment.note ?? '',
  }
}

export function getInvestmentTypeLabel(type: InvestmentType) {
  if (type === 'etf') {
    return 'ETF'
  }

  if (type === 'stock') {
    return 'Action'
  }

  if (type === 'crypto') {
    return 'Crypto'
  }

  if (type === 'real_estate') {
    return 'Immobilier'
  }

  if (type === 'cash') {
    return 'Liquidités'
  }

  return 'Autre'
}

export function getInvestmentTypeClasses(type: InvestmentType) {
  if (type === 'etf') {
    return {
      card: 'border-slate-900 bg-blue-100 text-blue-900 shadow-md',
      icon: 'bg-blue-100 text-blue-700',
      bar: 'bg-blue-500',
    }
  }

  if (type === 'stock') {
    return {
      card: 'border-slate-900 bg-emerald-100 text-emerald-900 shadow-md',
      icon: 'bg-emerald-100 text-emerald-700',
      bar: 'bg-emerald-500',
    }
  }

  if (type === 'crypto') {
    return {
      card: 'border-slate-900 bg-amber-100 text-amber-900 shadow-md',
      icon: 'bg-amber-100 text-amber-700',
      bar: 'bg-amber-500',
    }
  }

  if (type === 'real_estate') {
    return {
      card: 'border-slate-900 bg-violet-100 text-violet-900 shadow-md',
      icon: 'bg-violet-100 text-violet-700',
      bar: 'bg-violet-500',
    }
  }

  if (type === 'cash') {
    return {
      card: 'border-stone-200 bg-stone-50 text-slate-900',
      icon: 'bg-stone-100 text-slate-700',
      bar: 'bg-slate-500',
    }
  }

  return {
    card: 'border-slate-900 bg-rose-100 text-rose-900 shadow-md',
    icon: 'bg-rose-100 text-rose-700',
    bar: 'bg-rose-500',
  }
}

/** Couleur pleine (hex) du type d'actif — identité utilisée par le donut. */
export function getInvestmentTypeColor(type: InvestmentType): string {
  const colors: Record<InvestmentType, string> = {
    etf: '#4361ff',
    stock: '#2bc07e',
    crypto: '#ffcc33',
    real_estate: '#b9a3ff',
    cash: '#6e6482',
    other: '#ff8ac8',
  }

  return colors[type] ?? '#ff8ac8'
}

export function getInvestmentGain(investment: Investment) {
  return investment.currentValue - investment.investedAmount
}

/** Gain ou perte en pourcentage du montant investi, à une décimale. */
export function getReturnRate(investedAmount: number, currentValue: number) {
  if (investedAmount <= 0) return 0
  // `|| 0` : jamais « -0 % ».
  return Math.round(((currentValue - investedAmount) / investedAmount) * 1000) / 10 || 0
}

export function getInvestmentReturn(investment: Investment) {
  return getReturnRate(investment.investedAmount, investment.currentValue)
}

/** « +4,2 % », « -9,8 % », « 0 % ». */
export const formatReturn = (rate: number) =>
  `${rate > 0 ? '+' : ''}${String(rate).replace('.', ',')}\u00a0%`
