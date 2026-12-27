import { describe, expect, it } from 'vitest'

import type { RecurringPayment, Transaction } from '../types/budget'
import { clueLink, findGapClues, gapWithBank } from './balanceCheck'
import type { DuePayment } from './recurringDue'

const today = '2026-12-27'
let count = 0
const move = (values: Partial<Transaction>): Transaction => ({
  id: `m${++count}`, title: 'Marché', amount: 20, type: 'expense', category: 'groceries', accountId: 'a', date: '2026-12-20', ...values,
})
const due = (title: string, amount: number, values: Partial<RecurringPayment> = {}): DuePayment => ({
  payment: { id: title, title, amount, type: 'expense', category: 'housing', accountId: 'a', dayOfMonth: 5, isActive: true, ...values } as RecurringPayment,
  dueDate: '2026-12-05',
  laterCount: 0,
})
const clues = (gap: number, transactions: Transaction[], dues: DuePayment[] = []) =>
  findGapClues({ accountId: 'a', gap, transactions, due: dues, today })

describe('gapWithBank', () => {
  it('compte au centime, découvert compris', () => {
    expect(gapWithBank(100.1, 100.3)).toBe(-0.2)
    expect(gapWithBank(-50, 20)).toBe(-70)
    expect(gapWithBank(0.3, 0.1 + 0.2)).toBe(0)
  })
})

describe('findGapClues', () => {
  it('ne cherche rien quand les soldes sont égaux', () => {
    expect(clues(0, [move({ amount: 0 })])).toEqual([])
  })

  it('reconnaît une échéance oubliée, ou toutes ensemble', () => {
    const dues = [due('Loyer', 600), due('Internet', 30), due('Ailleurs', 5, { accountId: 'b' })]
    expect(clues(-600, [], dues)).toEqual([{ kind: 'due', titles: ['Loyer'], amount: 600 }])
    expect(clues(-630, [], dues)).toEqual([{ kind: 'due', titles: ['Loyer', 'Internet'], amount: 630 }])
    expect(clues(600, [], dues)).toEqual([])
    expect(clues(-5, [], dues)).toEqual([])
  })

  it('reconnaît un mouvement noté deux fois, sans le dire aussi en attente', () => {
    const found = clues(20, [move({ date: '2026-12-20' }), move({ date: '2026-12-22' })])
    expect(found).toEqual([{ kind: 'double', title: 'Marché', amount: 20, date: '2026-12-22', otherDate: '2026-12-20' }])
  })

  it('ne prend pas deux achats éloignés pour un doublon', () => {
    expect(clues(20, [move({ date: '2026-12-01' }), move({ date: '2026-12-10' })])).toEqual([])
  })

  it('propose un paiement récent pas encore passé, mais pas un ancien', () => {
    expect(clues(20, [move({})])).toMatchObject([{ kind: 'pending', date: '2026-12-20' }])
    expect(clues(20, [move({ date: '2026-12-10' })])).toEqual([])
    expect(clues(-20, [move({})])).toEqual([])
  })

  it('reconnaît un sens inversé', () => {
    expect(clues(-40, [move({ type: 'income' })])).toMatchObject([{ kind: 'reversed', type: 'income' }])
    expect(clues(40, [move({ date: '2026-12-01' })])).toMatchObject([{ kind: 'reversed', type: 'expense' }])
  })

  it('compte un virement du bon côté et ignore les autres comptes', () => {
    const transfer = move({ type: 'transfer', category: 'transfer', accountId: 'b', toAccountId: 'a' })
    expect(clues(-20, [transfer])).toMatchObject([{ kind: 'pending' }])
    expect(clues(20, [transfer])).toEqual([])
    expect(clues(20, [move({ accountId: 'b' })])).toEqual([])
  })
})

it('ouvre les mouvements du compte aux bonnes dates', () => {
  expect(clueLink('a', { date: '2026-12-22', otherDate: '2026-12-20' })).toBe(
    '/transactions?compte=a&du=2026-12-20&au=2026-12-22',
  )
})
