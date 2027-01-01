import { describe, expect, it } from 'vitest'
import type { RecurringPayment, Transaction } from '../types/budget'
import { getUpcoming } from './upcoming'
import { movementIdFor } from './recurringDue'

const RENT = '3f2a9c10-1111-4111-8111-111111111111'
const payment = (dayOfMonth: number, values: Partial<RecurringPayment> = {}): RecurringPayment => ({
  id: RENT, title: 'Loyer', amount: 650, category: 'housing', accountId: 'a1', dayOfMonth, isActive: true, type: 'expense',
  settledUntil: '2026-01-01', ...values,
})
const movement = (date: string, values: Partial<Transaction> = {}): Transaction => ({
  id: date, title: 'Courses', amount: 20, type: 'expense', category: 'groceries', accountId: 'a1', date, ...values,
})
const dues = (payments: RecurringPayment[], today: string, transactions: Transaction[] = []) =>
  getUpcoming(payments, transactions, today).dues.map(({ dueDate }) => dueDate)

describe('prochains mouvements', () => {
  it('fin d’année : la charge du 1er janvier y est, les mouvements du jour n’y sont pas', () => {
    const today = '2026-12-31'
    const created = payment(1, { settledUntil: '2026-12-30', createdAt: '2026-12-31T11:00:00Z' })
    expect(dues([created], today)).toEqual(['2027-01-01'])
    expect(
      getUpcoming([], ['2026-12-30', today, '2027-01-01', '2027-01-30', '2027-01-31'].map((date) => movement(date)), today)
        .movements.map(({ date }) => date),
    ).toEqual(['2027-01-01', '2027-01-30'])
  })

  it('une échéance du jour n’est plus « à venir »', () => {
    expect(dues([payment(31)], '2026-12-31')).toEqual([])
    expect(dues([payment(31)], '2026-12-30')).toEqual(['2026-12-31'])
  })

  it('mois courts : une charge du 31 tombe le dernier jour', () => {
    expect(dues([payment(31)], '2027-02-10')).toEqual(['2027-02-28'])
    expect(dues([payment(31)], '2028-02-10')).toEqual(['2028-02-29'])
    expect(dues([payment(31)], '2027-04-15')).toEqual(['2027-04-30'])
  })

  it('du 31 janvier, les 30 jours touchent trois mois', () => {
    expect(dues([payment(1)], '2027-01-31')).toEqual(['2027-02-01', '2027-03-01'])
    expect(dues([payment(31)], '2027-01-31')).toEqual(['2027-02-28'])
  })

  it('ne montre ni une charge en pause, ni une échéance déjà notée', () => {
    expect(dues([payment(5, { isActive: false })], '2026-12-31')).toEqual([])
    const noted = movement('2027-01-02', { id: movementIdFor(RENT, '2027-01-05') })
    expect(dues([payment(5)], '2026-12-31', [noted])).toEqual([])
    expect(getUpcoming([payment(5)], [], '2026-12-31', [noted]).dues).toEqual([])
  })
})
