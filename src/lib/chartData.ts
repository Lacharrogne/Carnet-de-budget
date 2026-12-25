import { getCurrency } from './currencyPreference'
import { getPreviousMonthKey as previousMonthKey } from './envelopes'
import type { BudgetCategoryId, Transaction } from '../types/budget'

/**
 * Données des graphiques de la page Analyse : rythme des dépenses du mois,
 * calendrier des dépenses, répartition par catégorie. Fonctions pures et
 * testées (chiffres d'argent : jamais de calcul dans les composants).
 *
 * Les mois sont des clés « AAAA-MM », les dates des chaînes « AAAA-MM-JJ ».
 */

const round = (value: number) => Math.round(value * 100) / 100

export function daysInMonth(monthKey: string): number {
  const [year, month] = monthKey.split('-').map(Number)
  return new Date(year, month, 0).getDate()
}

function expensesOf(transactions: Transaction[], monthKey: string) {
  return transactions.filter((transaction) => transaction.type === 'expense' && transaction.date.startsWith(monthKey))
}

/** Total des dépenses par jour du mois (index 0 = le 1er). */
export function dailyExpenses(transactions: Transaction[], monthKey: string): number[] {
  const totals = Array.from({ length: daysInMonth(monthKey) }, () => 0)
  for (const transaction of expensesOf(transactions, monthKey)) {
    const day = Number(transaction.date.slice(8, 10))
    if (day >= 1 && day <= totals.length) totals[day - 1] += Math.max(0, transaction.amount)
  }
  return totals.map(round)
}

/* -------------------------------------------------------------------------- */
/*  Rythme des dépenses : cumul jour après jour, ce mois contre le précédent  */
/* -------------------------------------------------------------------------- */

export type SpendingPace = {
  /** Nombre de jours affichés sur l'axe (le plus long des deux mois). */
  days: number
  /** Cumul de ce mois, jusqu'à aujourd'hui si c'est le mois en cours. */
  current: number[]
  /** Cumul du mois précédent, sur tout le mois. */
  previous: number[]
  currentTotal: number
  /** Dépensé le mois précédent à la même date (null si le mois est fini, ou si le précédent est vide). */
  previousAtSameDay: number | null
  /** Dernier jour connu du mois affiché (1–31). */
  lastDay: number
  isCurrentMonth: boolean
}

function cumulate(values: number[]): number[] {
  return values.reduce<number[]>((sums, value) => {
    sums.push(round((sums[sums.length - 1] ?? 0) + value))
    return sums
  }, [])
}

export function buildSpendingPace(transactions: Transaction[], monthKey: string, today: Date): SpendingPace {
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  const isCurrentMonth = todayKey === monthKey
  const currentDays = dailyExpenses(transactions, monthKey)
  const previousDays = dailyExpenses(transactions, previousMonthKey(monthKey))
  const lastDay = isCurrentMonth ? today.getDate() : currentDays.length

  const current = cumulate(currentDays).slice(0, lastDay)
  const previous = cumulate(previousDays)
  const currentTotal = current[current.length - 1] ?? 0

  return {
    days: Math.max(currentDays.length, previousDays.length),
    current,
    previous,
    currentTotal,
    previousAtSameDay: isCurrentMonth && previous.some((total) => total > 0) ? previous[Math.min(lastDay, previous.length) - 1] ?? 0 : null,
    lastDay,
    isCurrentMonth,
  }
}

/* -------------------------------------------------------------------------- */
/*  Calendrier des dépenses                                                   */
/* -------------------------------------------------------------------------- */

export type SpendingDay = {
  day: number
  amount: number
  count: number
  /** 0 (rien) à 4 (grosse journée), relatif au mois. */
  level: 0 | 1 | 2 | 3 | 4
  isFuture: boolean
}

export type SpendingCalendar = {
  /** Lignes de 7 cases (lundi → dimanche) ; `null` hors du mois. */
  weeks: (SpendingDay | null)[][]
  /** Jours écoulés sans aucune dépense. */
  noSpendDays: number
  biggestDay: SpendingDay | null
}

export function buildSpendingCalendar(transactions: Transaction[], monthKey: string, today: Date): SpendingCalendar {
  const [year, month] = monthKey.split('-').map(Number)
  const totals = dailyExpenses(transactions, monthKey)
  const counts = totals.map(() => 0)
  for (const transaction of expensesOf(transactions, monthKey)) {
    const day = Number(transaction.date.slice(8, 10))
    if (day >= 1 && day <= counts.length) counts[day - 1] += 1
  }

  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const max = Math.max(0, ...totals)
  const levelOf = (amount: number): SpendingDay['level'] => {
    if (amount <= 0 || max <= 0) return 0
    const ratio = amount / max
    return ratio > 0.66 ? 4 : ratio > 0.33 ? 3 : ratio > 0.12 ? 2 : 1
  }

  const days: SpendingDay[] = totals.map((amount, index) => ({
    day: index + 1,
    amount,
    count: counts[index],
    level: levelOf(amount),
    isFuture: new Date(year, month - 1, index + 1).getTime() > todayStart,
  }))

  const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7
  const cells: (SpendingDay | null)[] = [...Array.from({ length: offset }, () => null), ...days]
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (SpendingDay | null)[][] = []
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7))

  const elapsed = days.filter((day) => !day.isFuture)
  const biggestDay = elapsed.reduce<SpendingDay | null>(
    (best, day) => (day.amount > 0 && (!best || day.amount > best.amount) ? day : best),
    null,
  )

  return { weeks, noSpendDays: elapsed.filter((day) => day.amount <= 0).length, biggestDay }
}

/* -------------------------------------------------------------------------- */
/*  Répartition par catégorie                                                 */
/* -------------------------------------------------------------------------- */

export type CategoryShare = {
  id: BudgetCategoryId | 'autres'
  amount: number
  /** Part des dépenses du mois, 0–1. */
  share: number
  /** Emplacement de couleur 0–4, ou -1 pour « Autres ». */
  slot: number
  /** Nombre de catégories regroupées (pour « Autres »). */
  grouped?: number
}

/**
 * Les couleurs suivent la catégorie, pas son rang du mois : les 5 catégories
 * les plus dépensées sur tout l'historique gardent toujours la même teinte,
 * d'un mois à l'autre. Les autres sont regroupées en « Autres » (gris).
 */
export function categorySlots(transactions: Transaction[], maxSlots = 5): Map<BudgetCategoryId, number> {
  const totals = new Map<BudgetCategoryId, number>()
  for (const transaction of transactions) {
    if (transaction.type !== 'expense') continue
    totals.set(transaction.category, (totals.get(transaction.category) ?? 0) + Math.max(0, transaction.amount))
  }
  const ranked = [...totals.entries()].filter(([, amount]) => amount > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  return new Map(ranked.slice(0, maxSlots).map(([id], index) => [id, index]))
}

export function buildCategoryMix(allTransactions: Transaction[], monthKey: string, maxSlots = 5): CategoryShare[] {
  const slots = categorySlots(allTransactions, maxSlots)
  const totals = new Map<BudgetCategoryId, number>()
  for (const transaction of expensesOf(allTransactions, monthKey)) {
    totals.set(transaction.category, (totals.get(transaction.category) ?? 0) + Math.max(0, transaction.amount))
  }
  const monthTotal = [...totals.values()].reduce((sum, amount) => sum + amount, 0)
  if (monthTotal <= 0) return []

  const named: CategoryShare[] = []
  let otherAmount = 0
  let grouped = 0
  for (const [id, amount] of totals) {
    if (amount <= 0) continue
    const slot = slots.get(id)
    if (slot === undefined) {
      otherAmount += amount
      grouped += 1
    } else {
      named.push({ id, amount: round(amount), share: amount / monthTotal, slot })
    }
  }

  named.sort((a, b) => b.amount - a.amount)
  if (grouped > 0) named.push({ id: 'autres', amount: round(otherAmount), share: otherAmount / monthTotal, slot: -1, grouped })
  return named
}

/** Graduations « rondes » pour un axe en euros partant de 0. */
export function moneyTicks(max: number, target = 3): number[] {
  if (!(max > 0)) return [0]
  const rough = max / target
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= rough) ?? rough
  const ticks: number[] = []
  for (let value = 0; value < max + step - 1e-9; value += step) ticks.push(Math.round(value * 100) / 100)
  return ticks
}

/** « 1 200 € », « 12,5 k€ », dans la devise choisie, pour un axe ou une étiquette courte. */
export function formatAxisMoney(value: number): string {
  const { symbol } = getCurrency()
  if (Math.abs(value) >= 10000) return `${(value / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k${symbol}`
  return `${Math.round(value).toLocaleString('fr-FR')} ${symbol}`
}
