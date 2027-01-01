import { cents, formatMonths } from './amounts'
import { formatCurrency } from '../utils/formatCurrency'

/** Au-delà d'un siècle, autant dire que la dette ne se rembourse pas. */
const MAX_MONTHS = 1_200

/** `months` vaut `null` quand la mensualité ne couvre pas les intérêts : la dette ne baisse jamais. */
export type DebtSchedule = { months: number | null; interest: number }

/**
 * Durée et intérêts d'un remboursement à mensualité fixe. Chaque mois, les
 * intérêts (taux annuel / 12) s'ajoutent à ce qui reste, puis la mensualité
 * s'en déduit. `null` sans mensualité ou une fois la dette remboursée.
 */
export function getDebtSchedule(remaining: number, monthly: number | null, yearlyRate: number): DebtSchedule | null {
  if (!monthly || monthly <= 0 || remaining <= 0) return null
  const rate = Number.isFinite(yearlyRate) && yearlyRate > 0 ? yearlyRate / 1_200 : 0

  let left = cents(remaining)
  let interest = 0
  for (let months = 1; months <= MAX_MONTHS; months += 1) {
    const added = cents(left * rate)
    if (added >= monthly) break
    interest = cents(interest + added)
    left = cents(left + added - monthly)
    if (left <= 0) return { months, interest }
  }
  // Sans intérêts, une petite mensualité finit toujours par suffire.
  return rate === 0 ? { months: Math.ceil(remaining / monthly), interest: 0 } : { months: null, interest: 0 }
}

/** « 5 mois, dont 2,68 € d'intérêts » ; sans taux, « 4 mois ». */
export function describeSchedule({ months, interest }: { months: number; interest: number }): string {
  return interest > 0 ? `${formatMonths(months)}, dont ${formatCurrency(interest)} d’intérêts` : formatMonths(months)
}
