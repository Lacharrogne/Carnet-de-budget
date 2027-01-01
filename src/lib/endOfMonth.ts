import {
  getAdjacentMonthKey,
  getCurrentMonthKey,
  getTransactionsForMonth,
} from '../services/budgetStatsService'
import type { Account, RecurringPayment, Transaction } from '../types/budget'
import { getExpectedThisMonth, toDateKey } from './recurringDue'
import { sumMonthlyShares } from './recurringFrequency'
import { isPaidFromSavings, isSetAsideCategory, sumIncome, sumSpent } from './spending'

/**
 * « Votre fin de mois » : deux réponses séparées. Pur et testé.
 *
 * - `tone` : ce qui reste sur les comptes, rapporté à un mois de dépenses habituel ;
 * - `flow` : les revenus du mois couvrent-ils ses dépenses ?
 *
 * Un mois sans revenu noté n'est pas une fin de mois « juste » : l'argent peut
 * être déjà sur le compte.
 */

/** « Large » à partir de ce quart d'un mois habituel : une semaine de dépenses d'avance. */
export const COMFORT_SHARE = 0.25
/** Écart entre revenus et dépenses, en part des revenus, qu'on appelle « à l'équilibre ». */
export const EVEN_SHARE = 0.05
/** Sous ce nombre de jours suivis, l'estimation est provisoire. */
export const RELIABLE_DAYS = 14
/** Un premier mois commencé après ce jour est trop incomplet pour servir de repère. */
const LATEST_START_DAY = 7

export type ForecastTone = 'large' | 'juste' | 'decouvert'
export type ForecastFlow = 'above' | 'even' | 'below' | 'no-income'

export type EndOfMonthForecast = {
  daysInMonth: number
  daysElapsed: number
  daysRemaining: number
  /** Dépense « du quotidien » moyenne par jour observée ce mois-ci. */
  dailyPace: number
  /** Charges fixes encore à venir d'ici la fin du mois. */
  upcomingRecurring: number
  /** Versements fixes d'épargne encore à venir : ils quittent le compte sans être des dépenses. */
  upcomingSetAside: number
  /** Revenus récurrents encore attendus d'ici la fin du mois (salaire…). */
  upcomingRecurringIncome: number
  /** Dépenses restantes estimées (rythme quotidien + charges fixes). */
  projectedRemainingExpenses: number
  /** Argent restant estimé en fin de mois, sans l'épargne. */
  projectedEndBalance: number
  /** L'épargne est laissée de côté (faux s'il n'y a qu'elle). */
  excludesSavings: boolean
  /** Dépenses d'un mois habituel, charges fixes comprises. */
  usualMonth: number
  /** Revenus moins dépenses estimées sur le mois. */
  projectedMonthResult: number
  isProvisional: boolean
  tone: ForecastTone
  label: string
  message: string
  flow: ForecastFlow
  flowLabel: string
}

const TONES: Record<ForecastTone, { label: string; message: string }> = {
  large: {
    label: 'Fin de mois large',
    message: 'Il vous resterait au moins une semaine de dépenses d’avance.',
  },
  juste: {
    label: 'Fin de mois juste',
    message: 'Il vous resterait moins d’une semaine de dépenses d’avance.',
  },
  decouvert: {
    label: 'À découvert',
    message: 'À ce rythme, vos comptes finiraient le mois sous zéro.',
  },
}

const FLOWS: Record<ForecastFlow, string> = {
  above: 'Vos revenus dépassent vos dépenses.',
  even: 'Vos revenus et vos dépenses s’équilibrent.',
  below: 'Vos dépenses dépassent vos revenus.',
  'no-income': 'Ajoutez vos revenus du mois pour une prévision plus fiable.',
}

const cents = (value: number) => Math.round(value * 100)

export function getForecastTone(endBalance: number, usualMonth: number): ForecastTone {
  if (cents(endBalance) < 0) return 'decouvert'
  if (cents(endBalance) === 0) return 'juste'
  return cents(endBalance) < cents(usualMonth * COMFORT_SHARE) ? 'juste' : 'large'
}

export function getForecastFlow(income: number, result: number): ForecastFlow {
  if (cents(income) <= 0) return 'no-income'
  if (Math.abs(cents(result)) <= cents(income * EVEN_SHARE)) return 'even'
  return result > 0 ? 'above' : 'below'
}

const firstDay = (transactions: Transaction[]) =>
  transactions.reduce<string | null>(
    (first, { date }) => (first === null || date < first ? date.slice(0, 10) : first),
    null,
  )

/** Moyenne des trois mois précédents réellement suivis, `null` s'il n'y en a aucun. */
function averageMonth(transactions: Transaction[], monthKey: string): number | null {
  const start = firstDay(transactions)
  const totals = [-1, -2, -3].flatMap((delta) => {
    const key = getAdjacentMonthKey(monthKey, delta)
    const inMonth = getTransactionsForMonth(transactions, key)
    if (inMonth.length === 0) return []
    if (start?.startsWith(key) && Number(start.slice(8)) > LATEST_START_DAY) return []
    return [sumSpent(inMonth)]
  })
  if (totals.length === 0) return null
  return totals.reduce((sum, total) => sum + total, 0) / totals.length
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

/**
 * Le rythme quotidien est estimé sur les seules dépenses non récurrentes (ni mises
 * de côté, ni achats payés par un objectif, qui ne se répètent pas), puis
 * on ajoute les charges fixes et les revenus récurrents encore attendus. Seul
 * compte l'argent des comptes courants et des espèces ; sans aucun de ces
 * comptes, on prend l'épargne.
 */
export function getEndOfMonthForecast({
  transactions,
  recurringPayments,
  accounts,
  today = new Date(),
}: {
  transactions: Transaction[]
  recurringPayments: RecurringPayment[]
  accounts: Pick<Account, 'id' | 'type' | 'balance'>[]
  today?: Date
}): EndOfMonthForecast {
  const todayKey = toDateKey(today)
  const monthKey = getCurrentMonthKey(today)
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
  const daysElapsed = today.getDate()
  const daysRemaining = daysInMonth - daysElapsed

  const everyday = accounts.filter(({ type }) => type === 'current' || type === 'cash')
  const savings = accounts.filter(({ type }) => type === 'savings')
  const counted = everyday.length > 0 ? everyday : savings
  const balance = counted.reduce((total, account) => total + account.balance, 0)
  // Ce qui sort d'un livret mis de côté ne pèse pas sur le compte courant.
  const setAside = new Set(everyday.length > 0 ? savings.map(({ id }) => id) : [])
  const isCounted = ({ accountId }: { accountId: string }) => !setAside.has(accountId)

  const month = getTransactionsForMonth(transactions, monthKey)
  const everydaySpent = Math.max(
    0,
    sumSpent(month.filter((transaction) => !transaction.isRecurring && !isPaidFromSavings(transaction) && isCounted(transaction))),
  )
  const dailyPace = everydaySpent / daysElapsed

  const upcoming = getExpectedThisMonth(recurringPayments, transactions, todayKey).filter(isCounted)
  const sumOf = (payments: RecurringPayment[]) =>
    payments.reduce((total, payment) => total + payment.amount, 0)
  const isCharge = ({ type, category }: RecurringPayment) => type !== 'income' && !isSetAsideCategory(category)
  const upcomingRecurring = sumOf(upcoming.filter(isCharge))
  const upcomingSetAside = sumOf(upcoming.filter((payment) => payment.type !== 'income' && !isCharge(payment)))
  const upcomingRecurringIncome = sumOf(upcoming.filter(({ type }) => type === 'income'))

  const projectedRemainingExpenses = dailyPace * daysRemaining + upcomingRecurring
  const projectedEndBalance = balance - projectedRemainingExpenses - upcomingSetAside + upcomingRecurringIncome
  const projectedExpenses = sumSpent(month) + projectedRemainingExpenses
  const income = sumIncome(month) + upcomingRecurringIncome
  const projectedMonthResult = income - projectedExpenses

  // Jamais moins que les charges fixes : elles reviendront, même jamais notées.
  // Un mois habituel compte un douzième d'une charge annuelle, pas son montant entier.
  const usualMonth = Math.max(
    averageMonth(transactions, monthKey) ?? projectedExpenses,
    sumMonthlyShares(recurringPayments.filter((payment) => payment.isActive && isCharge(payment))),
  )

  const start = firstDay(transactions)
  const tone = getForecastTone(projectedEndBalance, usualMonth)
  const flow = getForecastFlow(income, projectedMonthResult)

  return {
    daysInMonth,
    daysElapsed,
    daysRemaining,
    dailyPace,
    upcomingRecurring,
    upcomingSetAside,
    upcomingRecurringIncome,
    projectedRemainingExpenses,
    projectedEndBalance,
    excludesSavings: setAside.size > 0,
    usualMonth,
    projectedMonthResult,
    isProvisional: start === null || daysBetween(start, todayKey) < RELIABLE_DAYS,
    tone,
    ...TONES[tone],
    flow,
    flowLabel: FLOWS[flow],
  }
}
