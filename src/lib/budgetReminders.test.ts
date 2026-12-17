import { describe, expect, it } from 'vitest'

import type { RecurringPayment } from '../types/budget'
import { buildBudgetReminders, daysUntilDayOfMonth } from './budgetReminders'

const payment = (overrides: Partial<RecurringPayment>): RecurringPayment => ({
  id: 'p',
  title: 'Loyer',
  amount: 620,
  category: 'logement' as RecurringPayment['category'],
  accountId: 'a',
  dayOfMonth: 5,
  isActive: true,
  type: 'expense',
  ...overrides,
})

const euros = (amount: number) => `${amount} €`

describe('daysUntilDayOfMonth', () => {
  it('compte dans le mois en cours', () => {
    expect(daysUntilDayOfMonth(20, new Date(2026, 11, 17))).toBe(3)
    expect(daysUntilDayOfMonth(17, new Date(2026, 11, 17))).toBe(0)
  })

  it('passe au mois suivant une fois la date dépassée', () => {
    expect(daysUntilDayOfMonth(2, new Date(2026, 11, 30))).toBe(3)
  })

  it('ramène le 31 au dernier jour des mois courts', () => {
    expect(daysUntilDayOfMonth(31, new Date(2027, 1, 26))).toBe(2) // 28 février
  })
})

describe('buildBudgetReminders', () => {
  const today = new Date(2026, 11, 17)

  it('rappelle les charges et revenus des 3 prochains jours', () => {
    const reminders = buildBudgetReminders(
      [
        payment({ id: 'loyer', dayOfMonth: 19 }),
        payment({ id: 'salaire', title: 'Salaire', amount: 2100, dayOfMonth: 18, type: 'income' }),
        payment({ id: 'loin', title: 'Assurance', dayOfMonth: 28 }),
      ],
      today,
      euros,
    )
    expect(reminders.map((reminder) => reminder.text)).toEqual([
      'Salaire : 2100 € attendu demain',
      'Loyer : 620 € prélevé dans 2 jours',
    ])
  })

  it('ignore les charges désactivées', () => {
    expect(
      buildBudgetReminders([payment({ dayOfMonth: 17, isActive: false })], today, euros),
    ).toEqual([])
  })

  it('met les sorties avant les entrées le même jour', () => {
    const reminders = buildBudgetReminders(
      [
        payment({ id: 'in', type: 'income', dayOfMonth: 17 }),
        payment({ id: 'out', dayOfMonth: 17 }),
      ],
      today,
      euros,
    )
    expect(reminders.map((reminder) => reminder.id)).toEqual(['expense-out', 'income-in'])
  })
})
