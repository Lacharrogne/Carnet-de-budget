import { describe, expect, it } from 'vitest'
import type { MonthlyBudget, RecurringPayment, Transaction } from '../types/budget'
import { getBudgetsToCopy, getPreviousMonthKey, getToAssign } from './envelopes'

const tx = (type: Transaction['type'], amount: number, date: string) =>
  ({ id: `${type}-${amount}-${date}`, type, amount, date, title: '', category: 'other', accountId: 'a' }) as Transaction
const budget = (category: MonthlyBudget['category'], limit: number, month: string): MonthlyBudget => ({
  id: `${month}-${category}`,
  category,
  limit,
  month,
})
const salary = { id: 's', title: 'Salaire', amount: 2100, type: 'income', isActive: true } as RecurringPayment

describe('getToAssign', () => {
  it('soustrait les enveloppes des revenus encaissés du mois', () => {
    const result = getToAssign(
      [tx('income', 2000, '2026-12-01'), tx('income', 150, '2026-12-10'), tx('expense', 80, '2026-12-03'), tx('income', 900, '2026-11-28'), tx('transfer', 500, '2026-12-02')],
      [salary],
      [budget('groceries', 400, '2026-12'), budget('leisure', 150, '2026-12'), budget('housing', 700, '2026-11')],
      '2026-12',
    )
    expect(result).toEqual({ income: 2150, source: 'received', assigned: 550, toAssign: 1600 })
  })

  it('se rabat sur les revenus récurrents prévus en début de mois', () => {
    const result = getToAssign([], [salary, { ...salary, id: 'x', isActive: false }], [budget('groceries', 400, '2026-12')], '2026-12')
    expect(result).toMatchObject({ income: 2100, source: 'expected', toAssign: 1700 })
  })

  it('ne se laisse pas tromper par un petit encaissement en début de mois', () => {
    const result = getToAssign([tx('income', 50, '2026-12-02')], [salary], [budget('groceries', 400, '2026-12')], '2026-12')
    expect(result).toMatchObject({ income: 2100, source: 'expected', toAssign: 1700 })
  })

  it('signale des enveloppes au-delà des revenus', () => {
    const result = getToAssign([tx('income', 300, '2026-12-01')], [], [budget('groceries', 400, '2026-12')], '2026-12')
    expect(result.toAssign).toBe(-100)
  })

  it('sans revenu connu, source « none »', () => {
    expect(getToAssign([], [], [], '2026-12').source).toBe('none')
  })
})

describe('reprise des enveloppes', () => {
  it('calcule le mois précédent, y compris en janvier', () => {
    expect(getPreviousMonthKey('2026-12')).toBe('2026-11')
    expect(getPreviousMonthKey('2027-01')).toBe('2026-12')
  })

  it('ne recopie que les catégories absentes ce mois-ci', () => {
    const toCopy = getBudgetsToCopy(
      [budget('groceries', 400, '2026-11'), budget('leisure', 150, '2026-11'), budget('leisure', 120, '2026-12'), budget('health', 0, '2026-11')],
      '2026-12',
    )
    expect(toCopy).toEqual([{ id: '2026-12-groceries', category: 'groceries', limit: 400, month: '2026-12' }])
  })

  it('reprend le mois en cours dans le suivant, sans écraser ce qui y est déjà réglé', () => {
    const budgets = [budget('groceries', 400, '2026-12'), budget('leisure', 150, '2026-12'), budget('groceries', 350, '2027-01')]
    expect(getBudgetsToCopy(budgets, '2027-01')).toEqual([
      { id: '2027-01-leisure', category: 'leisure', limit: 150, month: '2027-01' },
    ])
  })
})
