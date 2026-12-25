import { describe, expect, it } from 'vitest'

import { getDebtProgress } from '../components/debts/debtsHelpers'
import { getProgress } from '../components/goals/goalsHelpers'
import { getDaysBeforePayment } from '../components/recurring/recurringHelpers'
import type { Account } from '../types/budget'
import type { Debt } from '../types/debt'
import type { Investment } from '../types/investment'
import { getNetWorth } from './netWorth'

const account = (type: string, balance: number) => ({ type, balance }) as Account

describe('patrimoine', () => {
  const accounts = [account('current', 1000.1), account('savings', 500.2), account('investment', 3000)]
  const debts = [{ remainingAmount: 700 } as Debt]

  it('compte un compte investissement tant que rien ne le détaille', () => {
    expect(getNetWorth(accounts, [], debts)).toEqual({ liquid: 1500.3, investments: 3000, debts: 700, assets: 4500.3, net: 3800.3, ignored: 0 })
  })

  it('ne le compte pas deux fois avec les placements détaillés', () => {
    expect(getNetWorth(accounts, [{ currentValue: 3200 } as Investment], debts)).toMatchObject({ investments: 3200, net: 4000.3, ignored: 3000 })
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
  it('passe les fins de mois courts', () => {
    expect(getDaysBeforePayment(30, new Date(2026, 0, 31))).toBe(28)
    expect(getDaysBeforePayment(31, new Date(2026, 1, 28))).toBe(0)
    expect(getDaysBeforePayment(5, new Date(2026, 11, 25))).toBe(11)
    expect(getDaysBeforePayment(25, new Date(2026, 11, 25, 23, 30))).toBe(0)
  })
})
