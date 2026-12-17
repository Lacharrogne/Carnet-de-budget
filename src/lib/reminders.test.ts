import { describe, expect, it } from 'vitest'

import {
  buildTrialReminder,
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

describe('buildTrialReminder', () => {
  const hub = 'https://lescarnets.app/#hub'

  it("prévient dans les 3 derniers jours d'essai", () => {
    expect(buildTrialReminder('trialing', 2, hub)).toMatchObject({
      text: 'Plus que 2 jours d’essai : abonnez-vous pour garder votre carnet',
      href: hub,
    })
    expect(buildTrialReminder('trialing', 1, hub, { tutoiement: true })?.text).toBe(
      'Plus que 1 jour d’essai : abonne-toi pour garder ton carnet',
    )
  })

  it('se tait avant, après, et pour les abonnés', () => {
    expect(buildTrialReminder('trialing', 4, hub)).toBeNull()
    expect(buildTrialReminder('expired', 0, hub)).toBeNull()
    expect(buildTrialReminder('premium', 0, hub)).toBeNull()
  })
})
