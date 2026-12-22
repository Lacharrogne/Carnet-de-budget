import { describe, expect, it } from 'vitest'
import type { Transaction } from '../types/budget'
import { getAverageSpending, getFrequentTransactions } from './spendingHabits'

let nextId = 0
const spend = (title: string, amount: number, date: string, extra: Partial<Transaction> = {}): Transaction => ({
  id: `t${(nextId += 1)}`, title, amount, date, type: 'expense', category: 'groceries', accountId: 'a', ...extra,
})

describe('dépenses habituelles', () => {
  it('propose ce qui revient, avec le dernier montant', () => {
    const list = getFrequentTransactions(
      [
        spend('Boulangerie', 4.2, '2026-12-20'),
        spend('boulangerie ', 3.1, '2026-12-01'),
        spend('Boulangerie', 5, '2026-12-10'),
        spend('Essence', 60, '2026-12-02', { category: 'transport' }),
        spend('Essence', 55, '2026-11-02', { category: 'transport' }),
        spend('Cadeau', 40, '2026-12-12'),
      ],
      ['a'],
      '2026-12-22',
    )
    expect(list.map(({ title, amount, count }) => [title, amount, count])).toEqual([
      ['Boulangerie', 4.2, 3],
      ['Essence', 60, 2],
    ])
  })

  it('écarte récurrents, virements, mouvements liés, vieilles dates et comptes supprimés', () => {
    const pairs = [
      { isRecurring: true },
      { type: 'transfer' as const },
      { linkedDebtId: 'd' },
      { accountId: 'supprimé' },
    ].flatMap((extra, index) => [
      spend(`x${index}`, 10, '2026-12-01', extra),
      spend(`x${index}`, 10, '2026-12-02', extra),
    ])
    const old = [spend('vieux', 1, '2026-06-01'), spend('vieux', 1, '2026-06-02')]
    expect(getFrequentTransactions([...pairs, ...old], ['a'], '2026-12-22')).toEqual([])
  })
})

describe('dépense moyenne', () => {
  it('ne compte que les mois suivis, y compris à cheval sur deux années', () => {
    const list = [
      spend('a', 100, '2025-12-05'),
      spend('b', 200, '2025-11-05'),
      spend('mois courant', 999, '2026-01-05'),
      spend('autre', 50, '2025-12-05', { category: 'leisure' }),
    ]
    expect(getAverageSpending(list, 'groceries', '2026-01')).toEqual({ amount: 150, months: 2 })
    expect(getAverageSpending(list, 'leisure', '2026-01')).toEqual({ amount: 25, months: 2 })
    expect(getAverageSpending(list, 'health', '2026-01')).toBeNull()
    expect(getAverageSpending([], 'groceries', '2026-01')).toBeNull()
  })
})
