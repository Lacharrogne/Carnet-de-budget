import { describe, expect, it } from 'vitest'
import { getBudgetUsages } from '../services/budgetStatsService'
import type { Transaction } from '../types/budget'
import { buildCategoryMix, buildSpendingPace } from './chartData'
import { getAverageSpending } from './spendingHabits'
import { canBeRefunded, isRefund, spentByCategory, sumIncome, sumSpent } from './spending'

let id = 0
const move = (type: Transaction['type'], category: Transaction['category'], amount: number, extra: Partial<Transaction> = {}): Transaction => ({
  id: String((id += 1)), title: 'X', type, category, amount, accountId: 'a', date: '2026-12-10', ...extra,
})
// 120 € au restaurant, 90 € rendus par les amis.
const month = [
  move('income', 'salary', 2000, { date: '2026-12-01' }),
  move('expense', 'restaurant', 120),
  move('income', 'restaurant', 90, { date: '2026-12-12' }),
  move('expense', 'groceries', 60),
  move('transfer', 'transfer', 500),
]

describe('argent repris d’une épargne', () => {
  it('annule la mise de côté, sans gonfler les revenus', () => {
    const saved = move('expense', 'savings', 300, { savingRef: 'g1' })
    const back = move('income', 'savings', 300, { savingRef: 'g1' })
    expect(isRefund(back)).toBe(true)
    expect([sumSpent([...month, saved, back]), sumIncome([...month, back])]).toEqual([sumSpent(month), sumIncome(month)])
    expect(isRefund({ ...back, savingRef: undefined, linkedSinkingFundId: 'f1' })).toBe(true)
    // Les intérêts du livret restent un revenu.
    expect(isRefund(move('income', 'savings', 12))).toBe(false)
  })
})

describe('remboursements', () => {
  it('reconnaît un remboursement, pas un revenu', () => {
    expect(isRefund(month[2])).toBe(true)
    expect(isRefund(month[0])).toBe(false)
    expect(isRefund(month[1])).toBe(false)
    expect(isRefund(move('income', 'housing', 250, { isRecurring: true }))).toBe(false)
    expect(isRefund(move('income', 'other', 50, { title: 'Cadeau de mamie' }))).toBe(false)
    expect(isRefund(move('income', 'other', 50, { title: 'Remboursement caution' }))).toBe(true)
    expect(canBeRefunded(move('expense', 'savings', 50))).toBe(false)
  })

  it('baisse la dépense sans gonfler les revenus, à solde égal', () => {
    expect(sumIncome(month)).toBe(2000)
    expect(sumSpent(month)).toBe(90)
    expect(sumIncome(month) - sumSpent(month)).toBe(2000 + 90 - 120 - 60)
    expect([...spentByCategory(month)]).toEqual([['restaurant', 30], ['groceries', 60]])
  })

  it('compte dans le budget, la moyenne et les graphiques', () => {
    const [usage] = getBudgetUsages(month, [{ id: 'b', category: 'restaurant', limit: 60, month: '2026-12' }], '2026-12')
    expect(usage).toMatchObject({ spent: 30, remaining: 30, percentage: 50, status: 'safe' })
    expect(getAverageSpending(month, 'restaurant', '2027-01')?.amount).toBe(30)
    expect(buildCategoryMix(month, '2026-12').map((item) => [item.id, item.amount])).toEqual([['groceries', 60], ['restaurant', 30]])
    expect(buildSpendingPace(month, '2026-12', new Date(2026, 11, 20)).currentTotal).toBe(90)
  })

  it('un article rendu le mois suivant ne donne pas de part négative', () => {
    const refundOnly = [move('income', 'shopping', 50), move('expense', 'groceries', 20)]
    expect(buildCategoryMix(refundOnly, '2026-12').map((item) => [item.id, item.share])).toEqual([['groceries', 1]])
    const [usage] = getBudgetUsages(refundOnly, [{ id: 'b', category: 'shopping', limit: 100, month: '2026-12' }], '2026-12')
    expect(usage).toMatchObject({ spent: -50, remaining: 150, percentage: 0, status: 'safe' })
  })
})
