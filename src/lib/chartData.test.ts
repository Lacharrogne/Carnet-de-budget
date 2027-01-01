import { setCurrency } from './currencyPreference'
import { describe, expect, it, vi } from 'vitest'
import type { Transaction } from '../types/budget'
import {
  buildCategoryMix,
  buildSpendingCalendar,
  buildSpendingPace,
  categorySlots,
  dailyExpenses,
  daysInMonth,
  formatAxisMoney,
  moneyTicks,
} from './chartData'
import { getPreviousMonthKey as previousMonthKey } from './envelopes'

// Jeudi 17 décembre 2026.
const today = new Date(2026, 11, 17, 15, 0)

const tx = (date: string, amount: number, category: Transaction['category'] = 'groceries', type: Transaction['type'] = 'expense') =>
  ({ id: `${date}-${category}-${amount}`, title: 't', amount, type, category, accountId: 'a', date }) as Transaction

const transactions = [
  tx('2026-12-01', 620, 'housing'),
  tx('2026-12-01', 1850, 'salary', 'income'),
  tx('2026-12-03', 40),
  tx('2026-12-03', 25.5, 'restaurant'),
  tx('2026-12-10', 60, 'transport'),
  tx('2026-12-20', 99, 'shopping'),
  tx('2026-11-02', 620, 'housing'),
  tx('2026-11-15', 120),
  tx('2026-11-30', 30, 'health'),
  tx('2026-10-05', 15, 'subscriptions'),
  tx('2026-10-06', 10, 'other'),
]

describe('outils de mois', () => {
  it('connaît la longueur des mois et le mois précédent', () => {
    expect(daysInMonth('2026-02')).toBe(28)
    expect(daysInMonth('2028-02')).toBe(29)
    expect(previousMonthKey('2026-01')).toBe('2025-12')
  })

  it('additionne les dépenses par jour, sans les revenus', () => {
    const days = dailyExpenses(transactions, '2026-12')
    expect(days).toHaveLength(31)
    expect(days[0]).toBe(620)
    expect(days[2]).toBe(65.5)
  })
})

describe('buildSpendingPace', () => {
  it('cumule ce mois jusqu’à aujourd’hui et compare au mois dernier', () => {
    const pace = buildSpendingPace(transactions, '2026-12', today)
    expect(pace.isCurrentMonth).toBe(true)
    expect(pace.current).toHaveLength(17)
    expect(pace.currentTotal).toBe(745.5)
    expect(pace.previous).toHaveLength(30)
    expect(pace.previousAtSameDay).toBe(740)
    expect(pace.days).toBe(31)
  })

  it('montre tout un mois passé', () => {
    const pace = buildSpendingPace(transactions, '2026-11', today)
    expect(pace.current).toHaveLength(30)
    expect(pace.currentTotal).toBe(770)
    expect(pace.previousAtSameDay).toBeNull()
  })
})

describe('buildSpendingCalendar', () => {
  const calendar = buildSpendingCalendar(transactions, '2026-12', today)

  it('aligne le mois sur des semaines du lundi au dimanche', () => {
    // Le 1er décembre 2026 est un mardi.
    expect(calendar.weeks[0][0]).toBeNull()
    expect(calendar.weeks[0][1]?.day).toBe(1)
    expect(calendar.weeks.every((week) => week.length === 7)).toBe(true)
  })

  it('compte les jours sans dépense et trouve la plus grosse journée', () => {
    expect(calendar.noSpendDays).toBe(14)
    expect(calendar.biggestDay?.day).toBe(1)
    const day20 = calendar.weeks.flat().find((day) => day?.day === 20)
    expect(day20?.isFuture).toBe(true)
  })

  it('déduit un remboursement le jour où il arrive', () => {
    const lastDay = new Date(2026, 11, 31, 12)
    const sameDay = [tx('2026-12-31', 500, 'housing'), tx('2026-12-31', 45.3), tx('2026-12-31', 10, 'shopping', 'income')]
    const month = buildSpendingCalendar(sameDay, '2026-12', lastDay)
    expect(month.biggestDay).toMatchObject({ day: 31, amount: 535.3, count: 2 })
    expect(month.biggestDay?.amount).toBe(buildSpendingPace(sameDay, '2026-12', lastDay).currentTotal)

    // Arrivé un autre jour : ce jour passe sous zéro et reste un jour sans dépense.
    const later = [tx('2026-12-05', 80), tx('2026-12-20', 30, 'shopping', 'income')]
    expect(dailyExpenses(later, '2026-12')[19]).toBe(-30)
    expect(buildSpendingCalendar(later, '2026-12', lastDay)).toMatchObject({ noSpendDays: 30, biggestDay: { day: 5, amount: 80 } })
  })
})

describe('répartition par catégorie', () => {
  it('garde la couleur d’une catégorie d’un mois à l’autre', () => {
    const slots = categorySlots(transactions)
    expect(slots.get('housing')).toBe(0)
    expect(slots.get('groceries')).toBe(1)
    expect(categorySlots(transactions).get('housing')).toBe(slots.get('housing'))
  })

  it('regroupe les catégories hors palette en « Autres »', () => {
    const mix = buildCategoryMix(transactions, '2026-12', 3)
    expect(mix.map((item) => item.id)).toEqual(['housing', 'shopping', 'groceries', 'autres'])
    expect(mix[3]).toMatchObject({ amount: 85.5, slot: -1, grouped: 2 })
    expect(mix.reduce((sum, item) => sum + item.share, 0)).toBeCloseTo(1)
  })

  it('ne renvoie rien pour un mois sans dépense', () => {
    expect(buildCategoryMix(transactions, '2026-09')).toEqual([])
  })
})

describe('axes', () => {
  it('produit des graduations rondes et des montants courts', () => {
    expect(moneyTicks(745)).toEqual([0, 250, 500, 750])
    expect(formatAxisMoney(1200)).toBe('1\u202f200 €')
    expect(formatAxisMoney(12500)).toBe('12,5 k€')
    vi.stubGlobal('window', new EventTarget())
    setCurrency('CHF')
    expect(formatAxisMoney(1200)).toBe('1\u202f200 CHF')
    setCurrency('EUR')
    vi.unstubAllGlobals()
  })
})
