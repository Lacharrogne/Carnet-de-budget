import { describe, expect, it } from 'vitest'

import { getBudgetUsages } from '../services/budgetStatsService'
import type { MonthlyBudget, Transaction } from '../types/budget'
import { getBudgetProgress } from './budgetProgress'

const read = (text: string) => text.replace(/\s/g, ' ')

describe('progression d’un budget', () => {
  it('à 0 €, la première dépense dépasse, sans division par zéro', () => {
    const over = getBudgetProgress(60, 0)
    expect(over).toMatchObject({ percentage: 100, status: 'danger', remaining: -60 })
    expect(read(over.label)).toBe('60,00 € de trop')
    const untouched = getBudgetProgress(0, 0)
    expect(untouched).toMatchObject({ percentage: 0, status: 'safe', remaining: 0 })
    expect(read(untouched.label)).toBe('0 %')
  })

  it('à 100 % pile, le budget est tenu', () => {
    expect(getBudgetProgress(80, 80)).toMatchObject({ percentage: 100, status: 'warning', remaining: 0 })
    expect(getBudgetProgress(0.1 + 0.2, 0.3)).toMatchObject({ percentage: 100, status: 'warning', remaining: 0 })
  })

  it('dépassé, garde le vrai pourcentage et le montant de trop', () => {
    const over = getBudgetProgress(120, 80)
    expect(over).toMatchObject({ percentage: 150, status: 'danger', remaining: -40 })
    expect(read(over.label)).toBe('150 %')
    // Un centime de trop suffit, même si l'arrondi donne 100 %.
    expect(getBudgetProgress(80.01, 80)).toMatchObject({ percentage: 100, status: 'danger', remaining: -0.01 })
  })

  it('surveille à partir de 75 %, et un remboursement ne donne pas de négatif', () => {
    expect(getBudgetProgress(59, 80).status).toBe('safe')
    expect(getBudgetProgress(60, 80).status).toBe('warning')
    expect(getBudgetProgress(-10, 80)).toMatchObject({ percentage: 0, status: 'safe', remaining: 90 })
  })

  it('sert à chaque carte', () => {
    const spent = { id: 't', type: 'expense', category: 'restaurant', amount: 60, date: '2026-12-10' } as Transaction
    const budget: MonthlyBudget = { id: 'b', category: 'restaurant', month: '2026-12', limit: 0 }
    expect(getBudgetUsages([spent], [budget], '2026-12')[0]).toMatchObject({
      spent: 60, limit: 0, percentage: 100, status: 'danger', remaining: -60,
    })
  })
})
