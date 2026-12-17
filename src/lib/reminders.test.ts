import { describe, expect, it } from 'vitest'

import {
  daysBetween,
  relativeDayLabel,
  shouldShowReminders,
  toDayKey,
  type Reminder,
} from './reminders'

const one: Reminder[] = [{ id: 'a', emoji: '🔔', text: 'Rappel' }]

describe('shouldShowReminders', () => {
  it('montre une fois par jour', () => {
    expect(shouldShowReminders(one, null, '2026-12-17', 'on')).toBe(true)
    expect(shouldShowReminders(one, '2026-12-16', '2026-12-17', 'on')).toBe(true)
    expect(shouldShowReminders(one, '2026-12-17', '2026-12-17', 'on')).toBe(false)
  })

  it('se tait sans rappel ou si le réglage est coupé', () => {
    expect(shouldShowReminders([], null, '2026-12-17', 'on')).toBe(false)
    expect(shouldShowReminders(one, null, '2026-12-17', 'off')).toBe(false)
  })
})

describe('dates', () => {
  it('formate la date locale', () => {
    expect(toDayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
  })

  it("compte les jours, même au passage à l'heure d'été", () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
  })

  it('dit le jour en clair', () => {
    expect(relativeDayLabel(0)).toBe('aujourd’hui')
    expect(relativeDayLabel(1)).toBe('demain')
    expect(relativeDayLabel(3)).toBe('dans 3 jours')
  })
})
