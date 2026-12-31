import { describe, expect, it } from 'vitest'

import type { Account, AccountType, RecurringPayment, Transaction } from '../types/budget'
import { chooseAccounts, followUse, sortAccounts, type AccountUse } from './accountChoice'

const account = (id: string, type: AccountType): Account => ({
  id, name: id, type, balance: 100, emoji: '', colorClass: '', holder: '',
})
const movement = (accountId: string, date: string, more: Partial<Transaction> = {}): Transaction => ({
  id: `${accountId}-${date}`, title: 't', amount: 10, type: 'expense', category: 'groceries', accountId, date, ...more,
})
const charge = (accountId: string, createdAt: string | undefined, type: RecurringPayment['type'] = 'expense'): RecurringPayment => ({
  id: `${accountId}-${createdAt}`, title: 'c', amount: 10, category: 'housing', accountId, dayOfMonth: 1, isActive: true, type, createdAt,
})

// Le dernier compte créé arrive en tête de liste : ici, toujours l'épargne.
const livret = account('livret', 'savings')
const pea = account('pea', 'investment')
const courant = account('courant', 'current')
const joint = account('joint', 'current')
const especes = account('especes', 'cash')

const SPENDING: AccountUse[] = ['expense', 'recurringExpense', 'debt']
const ALL: AccountUse[] = [...SPENDING, 'income', 'recurringIncome', 'saving', 'transfer', 'other']
const pick = (...args: Parameters<typeof chooseAccounts>) => chooseAccounts(...args).accountId

describe('un seul compte', () => {
  it.each(ALL)('est proposé pour « %s », même si c’est un livret', (use) => {
    expect(pick(use, [courant])).toBe('courant')
    expect(pick(use, [livret])).toBe('livret')
    expect(pick(use, [pea])).toBe('pea')
  })

  it('un virement n’a alors pas de destination', () => {
    expect(chooseAccounts('transfer', [courant]).toAccountId).toBe('')
  })

  it('sans aucun compte, rien n’est proposé', () => {
    expect(chooseAccounts('expense', [])).toEqual({ accountId: '', toAccountId: '' })
    expect(chooseAccounts('transfer', [])).toEqual({ accountId: '', toAccountId: '' })
  })
})

describe('un compte courant et un livret', () => {
  const accounts = [livret, courant]

  it.each(ALL)('le compte courant est proposé pour « %s », même créé avant le livret', (use) => {
    expect(pick(use, accounts)).toBe('courant')
    expect(pick(use, [courant, livret])).toBe('courant')
  })

  it('jamais le livret pour une sortie, même s’il a servi la dernière fois', () => {
    const transactions = [
      movement('livret', '2026-12-30'),
      movement('livret', '2026-12-30', { category: 'debt', linkedDebtId: 'd' }),
    ]
    const payments = [charge('livret', '2026-12-30')]
    for (const use of SPENDING) expect(pick(use, accounts, { transactions, payments })).toBe('courant')
  })

  it('un virement va du compte courant vers le livret', () => {
    expect(chooseAccounts('transfer', accounts)).toEqual({ accountId: 'courant', toAccountId: 'livret' })
    const back = [movement('livret', '2026-12-30', { type: 'transfer', toAccountId: 'courant' })]
    expect(chooseAccounts('transfer', accounts, { transactions: back })).toEqual({ accountId: 'courant', toAccountId: 'livret' })
  })

  it('du livret, l’argent revient sur le compte courant', () => {
    expect(chooseAccounts('transfer', [pea, livret, courant], {}, 'livret').toAccountId).toBe('courant')
  })
})

describe('plusieurs comptes courants', () => {
  const accounts = [livret, joint, courant]

  it('sans historique, le premier compte courant de la liste', () => {
    for (const use of ALL) expect(pick(use, accounts)).toBe('joint')
  })

  it('le dernier compte utilisé pour la même opération, pas pour une autre', () => {
    const transactions = [
      movement('courant', '2026-12-20'),
      movement('joint', '2026-12-10'),
      movement('joint', '2026-12-28', { isRecurring: true }),
      movement('joint', '2026-12-29', { category: 'savings', linkedSavingGoalId: 'g' }),
      movement('joint', '2026-12-30', { type: 'income', category: 'salary' }),
      movement('courant', '2026-12-05', { category: 'debt', linkedDebtId: 'd' }),
    ]
    expect(pick('expense', accounts, { transactions })).toBe('courant')
    expect(pick('debt', accounts, { transactions })).toBe('courant')
    expect(pick('income', [courant, joint], { transactions })).toBe('joint')
    expect(pick('saving', [courant, joint], { transactions })).toBe('joint')
  })

  it('la date compte, pas l’ordre de la liste ; à date égale, le mouvement noté en dernier', () => {
    expect(pick('expense', accounts, { transactions: [movement('joint', '2026-11-01'), movement('courant', '2026-12-01')] })).toBe('courant')
    expect(pick('expense', accounts, { transactions: [movement('courant', '2026-12-01'), movement('joint', '2026-12-01')] })).toBe('courant')
  })

  it('une charge fixe suit la dernière charge ajoutée, un revenu fixe le dernier revenu', () => {
    const payments = [charge('joint', '2026-01-01'), charge('courant', '2026-12-01'), charge('joint', '2026-12-02', 'income')]
    expect(pick('recurringExpense', accounts, { payments })).toBe('courant')
    expect(pick('recurringIncome', [courant, joint], { payments })).toBe('joint')
    expect(pick('recurringExpense', accounts, { payments: [charge('courant', undefined)] })).toBe('courant')
  })

  it('un compte clôturé, absent de la liste, laisse la place au précédent', () => {
    const transactions = [movement('ferme', '2026-12-30'), movement('courant', '2026-12-01')]
    expect(pick('expense', accounts, { transactions })).toBe('courant')
  })

  it('un virement repart du dernier compte courant et vers le dernier livret utilisés', () => {
    const second = account('ldds', 'savings')
    const transactions = [movement('courant', '2026-12-01', { type: 'transfer', toAccountId: 'livret' })]
    expect(chooseAccounts('transfer', [second, ...accounts], { transactions })).toEqual({ accountId: 'courant', toAccountId: 'livret' })
    expect(chooseAccounts('transfer', [joint, courant])).toEqual({ accountId: 'joint', toAccountId: 'courant' })
  })

  it('en changeant de nature, le compte choisi reste, sinon il suit la nouvelle nature', () => {
    const history = { transactions: [movement('courant', '2026-12-20'), movement('joint', '2026-12-21', { type: 'income', category: 'salary' })] }
    expect(followUse('courant', 'expense', 'income', accounts, history).accountId).toBe('joint')
    expect(followUse('joint', 'expense', 'income', accounts, history).accountId).toBe('joint')
    expect(followUse('livret', 'expense', 'transfer', accounts, history)).toEqual({ accountId: 'livret', toAccountId: 'joint' })
  })
})

describe('sans compte courant', () => {
  it('les espèces passent avant l’épargne', () => {
    for (const use of ALL) expect(pick(use, [livret, especes])).toBe('especes')
  })

  it('entre un livret et un placement, la personne choisit elle-même pour une sortie', () => {
    for (const use of SPENDING) expect(pick(use, [pea, livret])).toBe('')
    expect(pick('saving', [pea, livret])).toBe('livret')
    expect(pick('income', [pea, livret])).toBe('livret')
  })
})

it('les comptes courants sont en tête de liste, l’ordre reste le même entre eux', () => {
  const list = [pea, livret, especes, joint, courant]
  expect(sortAccounts(list).map(({ id }) => id)).toEqual(['joint', 'courant', 'especes', 'livret', 'pea'])
  expect(list[0]).toBe(pea)
})
