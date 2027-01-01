import { describe, expect, it } from 'vitest'

import { describeSchedule, getDebtSchedule } from './debtSchedule'

describe('durée d’une dette', () => {
  it('compte les intérêts : 400 € à 3,2 %, 100 € par mois, demandent un cinquième mois', () => {
    expect(getDebtSchedule(400, 100, 0)).toEqual({ months: 4, interest: 0 })
    // 1,07 + 0,80 + 0,54 + 0,27 € les quatre premiers mois, puis 0,01 € sur les 2,68 € restants.
    expect(getDebtSchedule(400, 100, 3.2)).toEqual({ months: 5, interest: 2.69 })
  })

  it('suit un vrai prêt : 10 000 € à 5 %, 300 € par mois', () => {
    const schedule = getDebtSchedule(10_000, 300, 5)
    expect(schedule?.months).toBe(36)
    expect(schedule?.interest).toBeCloseTo(789, 0)
  })

  it('dit quand la mensualité ne couvre pas les intérêts', () => {
    expect(getDebtSchedule(10_000, 100, 12)?.months).toBeNull()
    expect(getDebtSchedule(10_000, 101, 12)?.months).toBeGreaterThan(400)
  })

  it('ne rend rien sans mensualité ou une fois remboursée, et ignore un taux illisible', () => {
    expect(getDebtSchedule(400, 0, 3)).toBeNull()
    expect(getDebtSchedule(400, null, 3)).toBeNull()
    expect(getDebtSchedule(0, 100, 3)).toBeNull()
    expect(getDebtSchedule(0.3, 0.1, Number.NaN)).toEqual({ months: 3, interest: 0 })
    expect(getDebtSchedule(100_000, 1, 0)?.months).toBe(100_000)
  })

  it('écrit la durée et les intérêts', () => {
    expect(describeSchedule({ months: 4, interest: 0 })).toBe('4 mois')
    expect(describeSchedule({ months: 5, interest: 2.69 }).replace(/\s/g, ' ')).toBe('5 mois, dont 2,69 € d’intérêts')
  })
})
