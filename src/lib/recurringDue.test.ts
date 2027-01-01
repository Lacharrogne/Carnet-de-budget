import { describe, expect, it } from 'vitest'

import type { RecurringPayment, Transaction } from '../types/budget'
import {
  buildDueMovement,
  dayBefore,
  dueDateIn,
  getDuePayments,
  getExpectedThisMonth,
  isHandledIn,
  monthEnd,
  movementIdFor,
} from './recurringDue'

const RENT = '3f2a9c10-1111-4111-8111-111111111111'
const TODAY = '2026-12-23'

const payment = (values: Partial<RecurringPayment> = {}): RecurringPayment => ({
  id: RENT,
  title: 'Loyer',
  amount: 650,
  category: 'housing',
  accountId: 'a1',
  dayOfMonth: 5,
  isActive: true,
  type: 'expense',
  settledUntil: '2026-11-30',
  ...values,
})
const movement = (values: Partial<Transaction> = {}): Transaction => ({
  id: 't1',
  title: 'Loyer',
  amount: 650,
  type: 'expense',
  category: 'housing',
  accountId: 'a1',
  date: '2026-12-05',
  ...values,
})
const dates = (payments: RecurringPayment[], transactions: Transaction[] = [], today = TODAY) =>
  getDuePayments(payments, transactions, today).map((item) => item.dueDate)

describe('jours d’échéance', () => {
  it('ramène un 31 au dernier jour des mois courts', () => {
    expect(dueDateIn({ dayOfMonth: 31 }, '2026-02')).toBe('2026-02-28')
    expect(dueDateIn({ dayOfMonth: 31 }, '2028-02-10')).toBe('2028-02-29')
    expect(monthEnd('2026-12-05')).toBe('2026-12-31')
    expect(dayBefore('2027-01-01')).toBe('2026-12-31')
  })
})

describe('identifiant du mouvement', () => {
  it('est toujours le même pour une charge et un mois, et reste un identifiant valide', () => {
    const id = movementIdFor(RENT, '2026-12-05')
    expect(id).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
    expect(movementIdFor(RENT, '2026-12-20')).toBe(id)
    expect(movementIdFor(RENT, '2027-01-05')).not.toBe(id)
    expect(movementIdFor('ffffffff-1111-4111-8111-111111111111', '2026-12-05')).toHaveLength(36)
  })
})

describe('échéances à noter', () => {
  it('demande à partir du jour même, pas avant', () => {
    expect(dates([payment()], [], '2026-12-04')).toEqual([])
    expect(dates([payment()], [], '2026-12-05')).toEqual(['2026-12-05'])
  })

  it('ne demande rien sans la colonne, en pause, ou pour une date déjà réglée', () => {
    expect(dates([payment({ settledUntil: undefined })])).toEqual([])
    expect(dates([payment({ isActive: false })])).toEqual([])
    expect(dates([payment({ settledUntil: '2026-12-31' })])).toEqual([])
    // Charge créée le 22 pour un loyer du 5 : le solde le comptait déjà.
    expect(dates([payment({ settledUntil: '2026-12-21' })])).toEqual([])
  })

  it('ne redemande pas quand le jour de la charge change dans le mois', () => {
    expect(dates([payment({ settledUntil: '2026-12-31', dayOfMonth: 20 })])).toEqual([])
  })

  it('propose la plus ancienne et compte les suivantes', () => {
    expect(getDuePayments([payment({ settledUntil: '2026-09-30' })], [], TODAY)).toMatchObject([
      { dueDate: '2026-10-05', laterCount: 2 },
    ])
  })

  it('reconnaît un mouvement confirmé même si son montant et sa date ont changé', () => {
    const noted = movement({ id: movementIdFor(RENT, '2026-12-05'), amount: 12, date: '2026-12-22' })
    expect(dates([payment()], [noted])).toEqual([])
  })

  it('reconnaît un mouvement tapé à la main : même nom, même montant, date proche', () => {
    expect(dates([payment()], [movement({ title: ' LOYER ', date: '2026-12-07' })])).toEqual([])
    expect(dates([payment()], [movement({ date: '2026-11-05' })])).toEqual(['2026-12-05'])
    expect(dates([payment()], [movement({ type: 'income' })])).toEqual(['2026-12-05'])
  })

  it('signale un mouvement ressemblant sans décider', () => {
    const similar = (values: Partial<Transaction>) =>
      getDuePayments([payment()], [movement(values)], TODAY)[0]?.lookalike?.id
    expect(similar({ amount: 660 })).toBe('t1')
    expect(similar({ title: 'Loyer décembre' })).toBe('t1')
    expect(similar({ title: 'Virement agence' })).toBe('t1')
    expect(similar({ title: 'Courses', amount: 40, category: 'groceries' })).toBeUndefined()
  })

  it('ne prend pas le mouvement d’une autre charge pour celui-ci', () => {
    const parking = payment({ id: 'aaaaaaaa-1111-4111-8111-111111111111', title: 'Parking' })
    const noted = buildDueMovement(parking, '2026-12-05')
    expect(getDuePayments([payment(), parking], [noted], TODAY)).toEqual([
      { payment: payment(), dueDate: '2026-12-05', laterCount: 0 },
    ])
  })
})

describe('ce qui doit encore passer ce mois-ci', () => {
  const expected = (values: Partial<RecurringPayment>, transactions: Transaction[] = [], today = TODAY) =>
    getExpectedThisMonth([payment(values)], transactions, today).length

  it('compte l’à-venir et ce qui attend sa confirmation, jamais ce qui est noté', () => {
    expect(expected({ dayOfMonth: 28 })).toBe(1)
    expect(expected({})).toBe(1)
    expect(expected({}, [movement()])).toBe(0)
    expect(expected({ settledUntil: '2026-12-31' })).toBe(0)
    expect(expected({ settledUntil: '2026-12-21' })).toBe(0)
  })

  it('garde l’ancien calcul sans la colonne', () => {
    expect(expected({ settledUntil: undefined })).toBe(0)
    expect(expected({ settledUntil: undefined, dayOfMonth: 28 })).toBe(1)
    expect(expected({ settledUntil: undefined, dayOfMonth: 31 }, [], '2026-11-30')).toBe(0)
  })

  it('retire du calendrier une échéance traitée', () => {
    expect(isHandledIn(payment(), '2026-12', [])).toBe(false)
    expect(isHandledIn(payment(), '2026-12', [movement()])).toBe(true)
    expect(isHandledIn(payment({ settledUntil: '2026-12-31' }), '2026-12', [])).toBe(true)
    expect(isHandledIn(payment({ settledUntil: '2026-12-22' }), '2026-12', [])).toBe(true)
  })
})

describe('charge créée le 31 décembre pour le 1er du mois', () => {
  const created = payment({ dayOfMonth: 1, settledUntil: '2026-12-30', createdAt: '2026-12-31T11:00:00Z' })

  it('n’apparaît pas avant sa création, puis chaque mois', () => {
    for (const month of ['2026-11', '2026-12']) expect(isHandledIn(created, month, [])).toBe(true)
    for (const month of ['2027-01', '2027-02']) expect(isHandledIn(created, month, [])).toBe(false)
    // Sans la colonne, ou si la base a réglé un jour trop tôt (heure de minuit).
    expect(isHandledIn({ ...created, settledUntil: undefined }, '2026-12', [])).toBe(true)
    expect(dates([{ ...created, settledUntil: '2026-11-30' }], [], '2026-12-31')).toEqual([])
  })

  it('n’est demandée qu’au 1er janvier, et ne pèse pas sur décembre', () => {
    expect(dates([created], [], '2026-12-31')).toEqual([])
    expect(getExpectedThisMonth([created], [], '2026-12-31')).toEqual([])
    expect(dates([created], [], '2027-01-01')).toEqual(['2027-01-01'])
  })

  it('confirmée pour un mois passé, elle a son mouvement ce mois-là', () => {
    const noted = buildDueMovement(created, '2026-12-01')
    expect(noted).toMatchObject({ date: '2026-12-01', title: 'Loyer' })
    expect(isHandledIn(created, '2026-12', [noted])).toBe(true)
    expect(isHandledIn(created, '2027-01', [noted])).toBe(false)
  })

  it('créée le jour même de l’échéance, elle est demandée', () => {
    expect(dates([payment({ dayOfMonth: 31, settledUntil: '2026-12-30', createdAt: '2026-12-31T11:00:00Z' })], [], '2026-12-31')).toEqual(['2026-12-31'])
  })
})

describe('mouvement enregistré', () => {
  it('reprend la charge, avec le montant et le jour corrigés', () => {
    expect(buildDueMovement(payment(), '2026-12-05', { amount: 655.129, date: '2026-12-07' })).toMatchObject({
      title: 'Loyer', amount: 655.13, date: '2026-12-07', type: 'expense', accountId: 'a1', isRecurring: true,
    })
  })
})
