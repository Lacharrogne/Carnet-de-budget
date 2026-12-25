import { describe, expect, it } from 'vitest'

import { getDebtProgress } from '../components/debts/debtsHelpers'
import { getProgress } from '../components/goals/goalsHelpers'
import { getDaysBeforePayment } from '../components/recurring/recurringHelpers'
import type { Account, RecurringPayment, SavingGoal, SinkingFund, Transaction } from '../types/budget'
import type { Debt } from '../types/debt'
import type { Investment } from '../types/investment'
import { getNetWorth, getSetAside } from './netWorth'

const account = (type: string, balance: number) => ({ type, balance }) as Account

describe('patrimoine', () => {
  const accounts = [account('current', 1000.1), account('savings', 500.2), account('investment', 3000)]
  const debts = [{ remainingAmount: 700 } as Debt]

  it('compte un compte investissement tant que rien ne le détaille', () => {
    expect(getNetWorth(accounts, [], debts)).toEqual({ liquid: 1500.3, setAside: 0, investments: 3000, debts: 700, assets: 4500.3, net: 3800.3, ignored: 0 })
  })

  it('ne le compte pas deux fois avec les placements détaillés', () => {
    expect(getNetWorth(accounts, [{ currentValue: 3200 } as Investment], debts)).toMatchObject({ investments: 3200, net: 4000.3, ignored: 3000 })
  })
})

describe('argent mis de côté', () => {
  const accounts = [{ id: 'c1', type: 'current', balance: 949.5 } as Account]
  const move = (target: Partial<Transaction>, amount: number, accountId = 'c1') =>
    ({ type: 'expense', category: 'savings', accountId, amount, ...target }) as Transaction
  const goal = { id: 'g1', currentAmount: 150.5 } as SavingGoal
  const fund = { id: 'f1', currentAmount: 20 } as SinkingFund

  it('ne fait pas baisser le patrimoine', () => {
    const setAside = getSetAside(accounts, [move({ linkedSavingGoalId: 'g1' }, 50.5)], [goal], [])
    // Les 100 € tapés à la main ne sont pas ajoutés : ils sont déjà sur un compte.
    expect(setAside).toBe(50.5)
    expect(getNetWorth(accounts, [], [], setAside).net).toBe(1000)
  })

  it('suit les objectifs encore là, et les comptes choisis', () => {
    const moves = [
      move({ linkedSinkingFundId: 'f1' }, 30),
      move({ linkedSavingGoalId: 'supprimé' }, 80),
      move({ linkedSavingGoalId: 'g1' }, 10, 'autre compte'),
    ]
    expect(getSetAside(accounts, moves, [goal], [fund])).toBe(20)
  })
})

describe('avancement', () => {
  it('ne dit « 100 % » que lorsque tout y est', () => {
    expect(getProgress(996, 1000)).toBe(99)
    expect(getProgress(1000, 1000)).toBe(100)
    expect(getProgress(0, 1000)).toBe(0)
    expect(getDebtProgress({ totalAmount: 1000, remainingAmount: 2 } as Debt)).toBe(99)
    expect(getDebtProgress({ totalAmount: 1000, remainingAmount: 0 } as Debt)).toBe(100)
  })
})

describe('jours avant une charge', () => {
  const days = (dayOfMonth: number, now: Date, more: Partial<RecurringPayment> = {}, moves: Transaction[] = []) =>
    getDaysBeforePayment({ id: 'r', title: 'Salle', amount: 10, type: 'expense', dayOfMonth, ...more } as RecurringPayment, moves, now)

  it('passe les fins de mois courts', () => {
    expect(days(30, new Date(2026, 0, 31))).toBe(28)
    expect(days(31, new Date(2026, 1, 28))).toBe(0)
    expect(days(5, new Date(2026, 11, 25))).toBe(11)
    expect(days(25, new Date(2026, 11, 25, 23, 30))).toBe(0)
  })

  it('une fois réglée, annonce la suivante', () => {
    const today = new Date(2026, 11, 25)
    expect(days(25, today, { settledUntil: '2026-12-31' })).toBe(31)
    const move = { type: 'expense', title: 'Salle', amount: 10, date: '2026-12-25' } as Transaction
    expect(days(25, today, { settledUntil: '2026-11-30' }, [move])).toBe(31)
    expect(days(25, today, { settledUntil: '2026-11-30' })).toBe(0)
  })
})
