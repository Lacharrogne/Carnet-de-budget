import { describe, expect, it } from 'vitest'
import type { Account, RecurringPayment, Transaction } from '../types/budget'
import { getEndOfMonthForecast, getForecastFlow, getForecastTone } from './endOfMonth'

const today = new Date(2026, 11, 28)
const account = (balance: number, type: Account['type'] = 'current') => ({ id: type, type, balance })
let nextId = 0
const move = (date: string, amount: number, extra: Partial<Transaction> = {}): Transaction => ({
  id: String((nextId += 1)), title: 'Marché', amount, type: 'expense', category: 'groceries',
  accountId: 'current', date, isRecurring: false, ...extra,
})
const salary = (date: string, amount: number) => move(date, amount, { type: 'income', category: 'salary', title: 'Salaire' })
const fixed = (amount: number, extra: Partial<RecurringPayment> = {}): RecurringPayment => ({
  id: 'r', title: 'Loyer', amount, category: 'housing', accountId: 'current', dayOfMonth: 30,
  isActive: true, type: 'expense', ...extra,
})
const forecast = (
  accounts: ReturnType<typeof account>[],
  transactions: Transaction[] = [],
  recurringPayments: RecurringPayment[] = [],
  day = today,
) => getEndOfMonthForecast({ accounts, transactions, recurringPayments, today: day })
/** Trois mois à 1 600 € de dépenses. */
const history = ['2026-09-05', '2026-10-05', '2026-11-05'].map((date) => move(date, 1600))

describe('l’exemple signalé', () => {
  const result = forecast([account(1205.2)], [move('2026-12-20', 45.3)])

  it('1 200,35 € restants et aucun revenu : « large », jamais « de peu »', () => {
    expect(result.projectedEndBalance).toBeCloseTo(1200.35, 2)
    expect(result.tone).toBe('large')
    expect(`${result.label} ${result.message}`).not.toMatch(/juste|de peu/)
  })

  it('invite à ajouter les revenus, et se dit provisoire', () => {
    expect(result.flow).toBe('no-income')
    expect(result.flowLabel).toBe('Ajoutez vos revenus du mois pour une prévision plus fiable.')
    expect(result.isProvisional).toBe(true)
  })
})

describe('argent restant', () => {
  it.each([
    [2000, 'large'], [400, 'large'], [399.99, 'juste'], [0, 'juste'], [-0.01, 'decouvert'], [-200, 'decouvert'],
  ] as const)('%d € pour 1 600 € de dépenses par mois : %s', (balance, tone) => {
    expect(forecast([account(balance)], history)).toMatchObject({ usualMonth: 1600, tone })
  })

  it('sans rien de noté ni d’argent, ce n’est pas « large »', () => {
    expect(getForecastTone(0, 0)).toBe('juste')
    expect(getForecastTone(100, 0)).toBe('large')
  })

  it('un salaire supérieur aux dépenses ne cache pas un découvert', () => {
    const result = forecast([account(-300)], [...history, salary('2026-12-01', 2000), move('2026-12-02', 100)])
    expect(result).toMatchObject({ tone: 'decouvert', flow: 'above' })
  })

  it('compte les charges fixes et les revenus encore attendus', () => {
    expect(forecast([account(600)], history, [fixed(700)]).projectedEndBalance).toBe(-100)
    const paid = forecast([account(600)], history, [fixed(700), fixed(1500, { id: 's', type: 'income', title: 'Salaire' })])
    expect(paid).toMatchObject({ projectedEndBalance: 1400, tone: 'large', flow: 'above' })
  })

  it('un livret plein ne rend pas le compte courant « large »', () => {
    const result = forecast([account(-200), account(5000, 'savings')], history)
    expect(result).toMatchObject({ projectedEndBalance: -200, tone: 'decouvert', excludesSavings: true })
    expect(forecast([account(100), account(400, 'cash'), account(9000, 'investment')], history).projectedEndBalance).toBe(500)
    expect(forecast([account(5000, 'savings')], history)).toMatchObject({ projectedEndBalance: 5000, excludesSavings: false })
  })

  it('une dépense payée par le livret ne pèse pas sur le compte courant', () => {
    const car = move('2026-12-10', 2800, { accountId: 'savings' })
    expect(forecast([account(1000), account(100, 'savings')], [...history, car])).toMatchObject({ dailyPace: 0, projectedEndBalance: 1000 })
  })
})

describe('mois habituel', () => {
  it('écarte un premier mois à peine commencé', () => {
    expect(forecast([account(100)], [move('2026-11-28', 45), move('2026-12-05', 1400)]).usualMonth).toBeCloseTo(1550, 5)
  })

  it('ne descend jamais sous les charges fixes', () => {
    expect(forecast([account(1000)], [move('2026-11-02', 50)], [fixed(900, { dayOfMonth: 5 })]).usualMonth).toBe(900)
  })
})

describe('revenus et dépenses', () => {
  it.each([
    [2000, 101, 'above'], [2000, 100, 'even'], [2000, -100, 'even'], [2000, -101, 'below'], [0, -50.15, 'no-income'],
  ] as const)('%d € de revenus, écart de %d € : %s', (income, result, flow) => {
    expect(getForecastFlow(income, result)).toBe(flow)
  })

  it('un remboursement n’est pas un revenu, un salaire attendu en est un', () => {
    const refund = move('2026-12-03', 20, { type: 'income', title: 'Remboursement' })
    expect(forecast([account(500)], [move('2026-12-02', 50), refund]).flow).toBe('no-income')
    expect(forecast([account(500)], [move('2026-12-02', 50)], [fixed(1500, { type: 'income' })]).flow).toBe('above')
  })
})

it.each([['2026-12-15', true], ['2026-12-14', false]])('premier mouvement le %s : provisoire %s', (date, isProvisional) => {
  expect(forecast([account(500)], [move(date, 10)]).isProvisional).toBe(isProvisional)
})
