import { describe, expect, it } from 'vitest'

import { getDeadlinePlan } from './goalsHelpers'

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
