import { describe, expect, it } from 'vitest'
import type { RecurringPayment } from '../types/budget'
import {
  countMatchingSessions,
  findSportMemberships,
  getCostPerSession,
  getMembershipKind,
  getMonthToDateRange,
} from './sessionCost'

const payment = (overrides: Partial<RecurringPayment>): RecurringPayment => ({
  id: 'p',
  title: 'Loyer',
  amount: 30,
  category: 'leisure',
  accountId: 'a',
  dayOfMonth: 5,
  isActive: true,
  type: 'expense',
  ...overrides,
})

describe('getMembershipKind', () => {
  it('reconnaît les abonnements sportifs courants', () => {
    expect(getMembershipKind('Basic-Fit')?.id).toBe('gym')
    expect(getMembershipKind('Salle de sport')?.id).toBe('gym')
    expect(getMembershipKind('Abonnement piscine municipale')?.id).toBe('pool')
    expect(getMembershipKind('Arkose escalade')?.id).toBe('climbing')
    expect(getMembershipKind('Cours de Pilates')?.id).toBe('yoga')
  })

  it('ignore ce qui n’a rien de sportif', () => {
    expect(getMembershipKind('Loyer')).toBeNull()
    expect(getMembershipKind('Netflix')).toBeNull()
    expect(getMembershipKind('Assurance habitation')).toBeNull()
  })
})

describe('findSportMemberships', () => {
  it('ne garde que les charges actives', () => {
    const result = findSportMemberships([
      payment({ id: '1', title: 'Fitness Park' }),
      payment({ id: '2', title: 'Fitness Park', isActive: false }),
      payment({ id: '3', title: 'Loyer' }),
      payment({ id: '4', title: 'Remboursement sport', type: 'income' }),
    ])
    expect(result.map((m) => m.payment.id)).toEqual(['1'])
  })
})

describe('coût par séance', () => {
  it('compte les séances du bon type et divise', () => {
    const gym = getMembershipKind('Basic-Fit')!
    const sessions = countMatchingSessions(['musculation', 'course', 'hiit', 'musculation'], gym)
    expect(sessions).toBe(3)
    expect(getCostPerSession(29.99, sessions)).toBe(10)
  })

  it('ne divise pas par zéro', () => {
    expect(getCostPerSession(29.99, 0)).toBeNull()
  })

  it('borne le mois en cours', () => {
    expect(getMonthToDateRange(new Date(2026, 11, 15))).toEqual({ from: '2026-12-01', to: '2026-12-15' })
  })
})
