import { describe, expect, it } from 'vitest'

import type { SavingGoal, SinkingFund } from '../../types/budget'
import { getDeadlinePlan, getMonthlyPlan } from './goalsHelpers'

const at = (hour: number) => new Date(2026, 11, 25, hour).getTime()

describe('échéance d’un objectif', () => {
  it.each([0, 9, 15, 23])('compte en jours du calendrier, à %i h comme à midi', (hour) => {
    expect(getDeadlinePlan('2026-12-26', 100, at(hour)).daysLeft).toBe(1)
    expect(getDeadlinePlan('2026-12-25', 100, at(hour))).toMatchObject({ isPast: false, daysLeft: 0 })
    expect(getDeadlinePlan('2026-12-24', 100, at(hour)).isPast).toBe(true)
  })

  it('ne se trompe pas d’un jour au changement d’heure', () => {
    expect(getDeadlinePlan('2027-04-01', 300, new Date(2027, 2, 2, 8).getTime()).daysLeft).toBe(30)
  })
})

describe('mensualités prévues', () => {
  const now = new Date(2026, 11, 31, 10).getTime()
  const goal = (currentAmount: number, deadline?: string) => ({ currentAmount, targetAmount: 500, deadline }) as SavingGoal
  const fund = { monthlyContribution: 40.5, currentAmount: 0, targetAmount: 600 } as SinkingFund

  it('additionne les fonds et le montant conseillé des objectifs datés', () => {
    expect(getDeadlinePlan('2027-04-30', 500, now).monthlyNeeded).toBe(125)
    expect(getMonthlyPlan([goal(0, '2027-04-30')], [], now)).toBe(125)
    expect(getMonthlyPlan([goal(0, '2027-04-30')], [fund], now)).toBe(165.5)
  })

  it('laisse de côté un objectif atteint, sans date ou dont la date est passée', () => {
    expect(getMonthlyPlan([goal(500, '2027-04-30'), goal(0), goal(0, '2026-12-01')], [fund], now)).toBe(40.5)
  })
})
