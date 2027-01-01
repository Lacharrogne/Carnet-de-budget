import type { RecurringFrequency, RecurringPayment } from '../types/budget'
import { cents } from './amounts'

/**
 * Fréquence d'une charge ou d'un revenu fixe. Pur et testé.
 *
 * Le montant noté est toujours celui d'un prélèvement : 480 € pour une assurance
 * payée une fois par an. L'équivalent par mois sert seulement aux totaux ; la fin
 * de mois et le calendrier prennent le vrai montant, le mois du prélèvement
 * (`dueDateIn`, `recurringDue.ts`).
 */
export const FREQUENCIES: { id: RecurringFrequency; name: string; per: string; months: number }[] = [
  { id: 'monthly', name: 'Mensuelle', per: 'par mois', months: 1 },
  { id: 'quarterly', name: 'Trimestrielle', per: 'par trimestre', months: 3 },
  { id: 'semiannual', name: 'Semestrielle', per: 'par semestre', months: 6 },
  { id: 'yearly', name: 'Annuelle', per: 'par an', months: 12 },
]

type Timed = Pick<RecurringPayment, 'frequency' | 'firstDueDate'>
type Priced = Pick<RecurringPayment, 'amount' | 'frequency'>

/** Sans fréquence notée (avant la migration 0041), une charge est mensuelle. */
export const getFrequency = (frequency: RecurringFrequency | undefined) =>
  FREQUENCIES.find(({ id }) => id === frequency) ?? FREQUENCIES[0]

export const isMonthly = ({ frequency }: Pick<RecurringPayment, 'frequency'>) => getFrequency(frequency).months === 1

const monthNumber = (key: string) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7))

/** Vrai si un prélèvement tombe ce mois-là : jamais avant la première échéance donnée. */
export function fallsInMonth(payment: Timed, monthKey: string): boolean {
  const { months } = getFrequency(payment.frequency)
  if (months === 1 || !payment.firstDueDate) return true
  const gap = monthNumber(monthKey) - monthNumber(payment.firstDueDate)
  return gap >= 0 && gap % months === 0
}

/** Part d'un mois, non arrondie : l'arrondi se fait à l'affichage, après l'addition. */
export const monthlyShare = ({ amount, frequency }: Priced) => amount / getFrequency(frequency).months

/** Ce qui sort vraiment en 12 mois. */
export const yearlyCost = ({ amount, frequency }: Priced) => amount * (12 / getFrequency(frequency).months)

export const sumMonthlyShares = (payments: Priced[]) =>
  cents(payments.reduce((total, payment) => total + monthlyShare(payment), 0))

export const sumYearlyCosts = (payments: Priced[]) =>
  cents(payments.reduce((total, payment) => total + yearlyCost(payment), 0))

/** « 480 € par an, soit 40 € par mois » ; rien à convertir pour une charge mensuelle. */
export function describeAmount(payment: Priced, format: (amount: number) => string): string {
  const real = `${format(payment.amount)} ${getFrequency(payment.frequency).per}`
  if (isMonthly(payment)) return real
  const share = monthlyShare(payment)
  const isExact = Math.abs(share - cents(share)) < 1e-9
  return `${real}, soit ${isExact ? '' : 'environ '}${format(cents(share))} par mois`
}
