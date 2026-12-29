import { describe, expect, it } from 'vitest'
import { getMonthView } from './monthView'

describe('getMonthView', () => {
  it('les budgets vont un mois plus loin, pas deux', () => {
    expect(getMonthView('2026-12', '2026-12', true)).toMatchObject({ isCurrentMonth: true, canGoNext: true })
    expect(getMonthView('2027-01', '2026-12', true)).toEqual({
      monthKey: '2027-01', isCurrentMonth: false, isNextMonth: true, canGoNext: false,
    })
    expect(getMonthView('2027-02', '2026-12', true).monthKey).toBe('2027-01')
  })

  it('les autres pages s’arrêtent au mois en cours', () => {
    expect(getMonthView('2027-01', '2026-12')).toEqual({
      monthKey: '2026-12', isCurrentMonth: true, isNextMonth: false, canGoNext: false,
    })
    expect(getMonthView('2026-10', '2026-12')).toMatchObject({ monthKey: '2026-10', canGoNext: true })
  })

  it('le mois préparé devient le mois en cours le 1er', () => {
    expect(getMonthView('2027-01', '2027-01', true)).toMatchObject({ isCurrentMonth: true, isNextMonth: false })
  })
})
