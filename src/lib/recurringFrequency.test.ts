import { describe, expect, it } from 'vitest'

import type { RecurringFrequency, RecurringPayment } from '../types/budget'
import { buildBudgetReminders } from './budgetReminders'
import { getEndOfMonthForecast } from './endOfMonth'
import { getToAssign } from './envelopes'
import { dueDateIn, getDuePayments, getExpectedThisMonth, getNextDueDate, isHandledIn } from './recurringDue'
import { describeAmount, sumMonthlyShares, sumYearlyCosts } from './recurringFrequency'
import { readTiming } from './recurringForm'
import { getUpcoming } from './upcoming'

const charge = (values: Partial<RecurringPayment> = {}): RecurringPayment => ({
  id: '3f2a9c10-1111-4111-8111-111111111111', title: 'Assurance', amount: 480, category: 'housing', accountId: 'a1',
  dayOfMonth: 15, isActive: true, type: 'expense', settledUntil: '2026-01-01', frequency: 'yearly', firstDueDate: '2027-03-15', ...values,
})
/** Toutes les échéances d'une année. */
const dueIn = (payment: RecurringPayment, year: number) =>
  Array.from({ length: 12 }, (_, index) => dueDateIn(payment, `${year}-${String(index + 1).padStart(2, '0')}`)).filter(Boolean)
const euros = (amount: number) => `${String(amount).replace('.', ',')} €`

describe('mois prélevés', () => {
  it.each<[RecurringFrequency, string[], string[]]>([
    ['quarterly', ['2026-11-30'], ['2027-02-28', '2027-05-30', '2027-08-30', '2027-11-30']],
    ['semiannual', ['2026-11-30'], ['2027-05-30', '2027-11-30']],
    ['yearly', ['2026-11-30'], ['2027-11-30']],
  ])('%s : rien avant la première échéance, puis d’une année à l’autre', (frequency, first, next) => {
    const payment = charge({ frequency, dayOfMonth: 30, firstDueDate: '2026-11-30' })
    expect(dueIn(payment, 2025)).toEqual([])
    expect(dueIn(payment, 2026)).toEqual(first)
    expect(dueIn(payment, 2027)).toEqual(next)
  })

  it('mensuelle, ou sans fréquence notée : tous les mois, comme avant', () => {
    for (const frequency of ['monthly', undefined] as const) {
      const payment = charge({ frequency, firstDueDate: undefined, dayOfMonth: 31 })
      expect(dueIn(payment, 2027)).toHaveLength(12)
      expect(dueDateIn(payment, '2027-02')).toBe('2027-02-28')
    }
  })

  it('29 février : le 28 les autres années, puis de nouveau le 29', () => {
    const payment = charge({ dayOfMonth: 29, firstDueDate: '2028-02-29' })
    expect([2028, 2029, 2030, 2031, 2032].map((year) => dueIn(payment, year)[0])).toEqual([
      '2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29',
    ])
    expect(dueIn(charge({ frequency: 'semiannual', dayOfMonth: 29, firstDueDate: '2028-02-29' }), 2029)).toEqual(['2029-02-28', '2029-08-29'])
    expect(dueIn(charge({ frequency: 'quarterly', dayOfMonth: 29, firstDueDate: '2028-02-29' }), 2028)).toEqual([
      '2028-02-29', '2028-05-29', '2028-08-29', '2028-11-29',
    ])
  })
})

describe('montants', () => {
  it('dit le montant réel et son équivalent par mois', () => {
    expect(describeAmount({ amount: 480, frequency: 'yearly' }, euros)).toBe('480 € par an, soit 40 € par mois')
    expect(describeAmount({ amount: 90, frequency: 'quarterly' }, euros)).toBe('90 € par trimestre, soit 30 € par mois')
    expect(describeAmount({ amount: 100, frequency: 'semiannual' }, euros)).toBe('100 € par semestre, soit environ 16,67 € par mois')
    expect(describeAmount({ amount: 14, frequency: 'monthly' }, euros)).toBe('14 € par mois')
  })

  it('additionne les équivalents par mois, et les montants réels sur un an', () => {
    const payments = [
      { amount: 650 }, { amount: 14, frequency: 'monthly' as const }, { amount: 100, frequency: 'quarterly' as const },
      { amount: 100, frequency: 'semiannual' as const }, { amount: 100, frequency: 'yearly' as const },
    ]
    // 650 + 14 + 33,333 + 16,667 + 8,333 : arrondi une seule fois.
    expect(sumMonthlyShares(payments)).toBe(722.33)
    expect(sumYearlyCosts(payments)).toBe(650 * 12 + 14 * 12 + 400 + 200 + 100)
  })
})

describe('le montant réel, le mois du prélèvement seulement', () => {
  const accounts = [{ id: 'a1', type: 'current' as const, balance: 1000 }]
  const forecast = (payment: RecurringPayment, today: Date) =>
    getEndOfMonthForecast({ transactions: [], recurringPayments: [payment], accounts, today })

  it.each<RecurringFrequency>(['quarterly', 'semiannual', 'yearly'])('fin de mois, %s', (frequency) => {
    const payment = charge({ frequency })
    expect(forecast(payment, new Date(2027, 1, 10))).toMatchObject({ upcomingRecurring: 0, projectedEndBalance: 1000 })
    expect(forecast(payment, new Date(2027, 2, 10))).toMatchObject({ upcomingRecurring: 480, projectedEndBalance: 520 })
    expect(forecast(payment, new Date(2027, 3, 10))).toMatchObject({ upcomingRecurring: 0, projectedEndBalance: 1000 })
  })

  it('un mois habituel compte un douzième d’une charge annuelle', () => {
    expect(forecast(charge(), new Date(2027, 3, 10)).usualMonth).toBe(40)
  })

  it('calendrier : annoncée 30 jours avant, même de décembre à janvier', () => {
    const payment = charge({ dayOfMonth: 5, firstDueDate: '2027-01-05' })
    expect(getUpcoming([payment], [], '2026-12-20').dues.map(({ dueDate }) => dueDate)).toEqual(['2027-01-05'])
    expect(getUpcoming([payment], [], '2027-01-20').dues).toEqual([])
    expect(isHandledIn(payment, '2027-02', [])).toBe(true)
    expect(getExpectedThisMonth([payment], [], '2027-02-01')).toEqual([])
  })

  it('une prime annuelle n’est à répartir que le mois où elle arrive', () => {
    const bonus = charge({ type: 'income', amount: 1200 })
    expect(getToAssign([], [bonus], [], '2027-02').income).toBe(0)
    expect(getToAssign([], [bonus], [], '2027-03').income).toBe(1200)
  })
})

describe('à confirmer', () => {
  it('une fois par échéance, et la prochaine est un an plus tard', () => {
    const payment = charge({ dayOfMonth: 31, firstDueDate: '2026-12-31' })
    expect(getDuePayments([payment], [], '2026-12-30')).toEqual([])
    expect(getDuePayments([payment], [], '2027-01-10')).toMatchObject([{ dueDate: '2026-12-31', laterCount: 0 }])
    const settled = { ...payment, settledUntil: '2026-12-31' }
    expect(getDuePayments([settled], [], '2027-01-10')).toEqual([])
    expect(getNextDueDate(settled, [], '2027-01-10')).toBe('2027-12-31')
    expect(getNextDueDate(charge({ dayOfMonth: 29, firstDueDate: '2028-02-29', settledUntil: '2028-02-29' }), [], '2028-03-01')).toBe('2029-02-28')
  })
})

describe('rappels à l’avance', () => {
  const texts = (today: Date, lastShownDay: string | null = null, payment = charge()) =>
    buildBudgetReminders([payment], today, euros, { lastShownDay }).map(({ text }) => text)

  it('30 jours avant, puis 7 jours avant, puis les 3 derniers jours', () => {
    expect(texts(new Date(2027, 1, 12), '2027-02-11')).toEqual([])
    expect(texts(new Date(2027, 1, 13), '2027-02-12')).toEqual(['Assurance : 480 € prélevé dans 30 jours, le 15 mars'])
    expect(texts(new Date(2027, 1, 14), '2027-02-13')).toEqual([])
    expect(texts(new Date(2027, 2, 8), '2027-03-07')).toEqual(['Assurance : 480 € prélevé dans 7 jours, le 15 mars'])
    expect(texts(new Date(2027, 2, 9), '2027-03-08')).toEqual([])
    expect(texts(new Date(2027, 2, 14), '2027-03-13')).toEqual(['Assurance : 480 € prélevé demain'])
  })

  it('carnet pas ouvert ce jour-là : à la prochaine ouverture, une seule fois', () => {
    expect(texts(new Date(2027, 1, 20), '2027-02-10')).toEqual(['Assurance : 480 € prélevé dans 23 jours, le 15 mars'])
    expect(texts(new Date(2027, 2, 10), '2027-02-20')).toEqual(['Assurance : 480 € prélevé dans 5 jours, le 15 mars'])
  })

  it('passe d’une année à l’autre, et pas pour une charge mensuelle', () => {
    const january = charge({ dayOfMonth: 1, firstDueDate: '2027-01-01' })
    expect(texts(new Date(2026, 11, 25), '2026-12-24', january)).toEqual(['Assurance : 480 € prélevé dans 7 jours, le 1er janvier'])
    expect(texts(new Date(2027, 2, 8), null, charge({ frequency: 'monthly', firstDueDate: undefined }))).toEqual([])
  })

  it('passe devant les rappels de la semaine : trois au plus sont montrés', () => {
    const rent = charge({ id: 'rent', title: 'Loyer', frequency: undefined, firstDueDate: undefined, dayOfMonth: 9 })
    expect(buildBudgetReminders([rent, charge()], new Date(2027, 2, 8), euros)[0].text).toContain('dans 7 jours')
  })
})

describe('date saisie dans le formulaire', () => {
  const today = '2027-01-01'
  const read = (values: Partial<Parameters<typeof readTiming>[0]>) =>
    readTiming({ frequency: 'yearly', dayOfMonth: 1, nextDueDate: '2027-03-15', today, ...values })

  it('garde le jour de la date, et refuse une date vide, passée ou trop lointaine', () => {
    expect(read({})).toEqual({ frequency: 'yearly', dayOfMonth: 15, firstDueDate: '2027-03-15' })
    expect(read({ nextDueDate: '' })).toMatch(/Choisissez la date/)
    expect(read({ nextDueDate: '2026-12-31' })).toMatch(/passée/)
    expect(read({ nextDueDate: '2029-01-01' })).toMatchObject({ firstDueDate: '2029-01-01' })
    expect(read({ nextDueDate: '2029-01-02' })).toMatch(/deux ans/)
  })

  it('renommer une charge du 29 février ne la déplace pas au 28', () => {
    const previous = charge({ dayOfMonth: 29, firstDueDate: '2028-02-29' })
    expect(read({ previous, nextDueDate: '2029-02-28', shownDate: '2029-02-28', today: '2028-05-01' })).toEqual({
      frequency: 'yearly', dayOfMonth: 29, firstDueDate: '2028-02-29',
    })
  })

  it('refuse une échéance déjà réglée, accepte celle qui attend sa confirmation', () => {
    const previous = charge({ settledUntil: '2027-01-31', frequency: 'monthly', firstDueDate: undefined })
    expect(read({ previous, nextDueDate: '2027-01-20' })).toMatch(/déjà réglée jusqu’au 31 janvier 2027/)
    const waiting = charge({ dayOfMonth: 20, firstDueDate: '2026-12-20' })
    expect(read({ previous: waiting, nextDueDate: '2026-12-20', shownDate: '2026-12-20' })).toMatchObject({ firstDueDate: '2026-12-20' })
  })

  it('mensuelle : rien de nouveau n’est envoyé si la base n’a pas la colonne', () => {
    expect(read({ frequency: 'monthly', dayOfMonth: 5 })).toEqual({ dayOfMonth: 5 })
    expect(read({ frequency: 'monthly', dayOfMonth: 5, previous: charge() })).toEqual({ dayOfMonth: 5, frequency: 'monthly' })
    expect(read({ frequency: 'monthly', dayOfMonth: 32 })).toMatch(/entre 1 et 31/)
  })
})
