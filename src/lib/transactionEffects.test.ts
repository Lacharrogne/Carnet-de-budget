import { describe, expect, it } from 'vitest'
import type { Account, MonthlyBudget, Transaction } from '../types/budget'
import {
  getDebtRemainingUpdatesForTransaction,
  getSavingGoalAmountUpdatesForTransaction,
  getTransactionBalanceUpdates,
  mergeBalanceUpdates,
  reverseBalanceUpdates,
  updateAccountBalancesInList,
  upsertMonthlyBudgetInList,
} from './transactionEffects'

function tx(overrides: Partial<Transaction>): Transaction {
  return {
    id: 't1',
    title: 'Test',
    amount: 50,
    type: 'expense',
    category: 'groceries',
    accountId: 'a1',
    date: '2026-12-17',
    ...overrides,
  } as Transaction
}

const accounts = [
  { id: 'a1', name: 'Courant', balance: 100 },
  { id: 'a2', name: 'Livret', balance: 1000 },
] as Account[]

describe('getTransactionBalanceUpdates', () => {
  it('ajoute un revenu et retire une dépense', () => {
    expect(getTransactionBalanceUpdates(tx({ type: 'income' }))).toEqual([
      { accountId: 'a1', amount: 50 },
    ])
    expect(getTransactionBalanceUpdates(tx({}))).toEqual([
      { accountId: 'a1', amount: -50 },
    ])
  })

  it("déplace l'argent lors d'un virement", () => {
    expect(
      getTransactionBalanceUpdates(tx({ type: 'transfer', toAccountId: 'a2' })),
    ).toEqual([
      { accountId: 'a1', amount: -50 },
      { accountId: 'a2', amount: 50 },
    ])
  })

  it('ignore un virement vers le même compte et les montants nuls', () => {
    expect(
      getTransactionBalanceUpdates(tx({ type: 'transfer', toAccountId: 'a1' })),
    ).toEqual([])
    expect(getTransactionBalanceUpdates(tx({ amount: 0 }))).toEqual([])
  })
})

describe('mise à jour des soldes', () => {
  it('fusionne les mouvements par compte et retire les nuls', () => {
    expect(
      mergeBalanceUpdates([
        { accountId: 'a1', amount: -50 },
        { accountId: 'a1', amount: 50 },
        { accountId: 'a2', amount: 20 },
      ]),
    ).toEqual([{ accountId: 'a2', amount: 20 }])
  })

  it("annuler puis réappliquer une modification laisse le bon solde", () => {
    const before = tx({ amount: 30 })
    const after = tx({ amount: 45 })
    const updates = [
      ...reverseBalanceUpdates(getTransactionBalanceUpdates(before)),
      ...getTransactionBalanceUpdates(after),
    ]
    const result = updateAccountBalancesInList(accounts, updates)
    expect(result[0].balance).toBe(85)
    expect(result[1]).toBe(accounts[1])
  })
})

describe('liens dette / objectif', () => {
  it('réduit la dette restante à l’application, la rétablit à l’annulation', () => {
    const repayment = tx({ category: 'debt', linkedDebtId: 'd1' })
    expect(getDebtRemainingUpdatesForTransaction(repayment, 'apply')).toEqual([
      { debtId: 'd1', amount: -50 },
    ])
    expect(getDebtRemainingUpdatesForTransaction(repayment, 'reverse')).toEqual([
      { debtId: 'd1', amount: 50 },
    ])
  })

  it("n'alimente un objectif que pour une dépense d'épargne liée", () => {
    expect(
      getSavingGoalAmountUpdatesForTransaction(
        tx({ category: 'savings', linkedSavingGoalId: 'g1' }),
        'apply',
      ),
    ).toEqual([{ goalId: 'g1', amount: 50 }])
    expect(
      getSavingGoalAmountUpdatesForTransaction(
        tx({ linkedSavingGoalId: 'g1' }),
        'apply',
      ),
    ).toEqual([])
  })
})

describe('upsertMonthlyBudgetInList', () => {
  const list = [
    { id: 'b1', category: 'groceries', limit: 300, month: '2026-12' },
  ] as MonthlyBudget[]

  it('remplace le budget de même catégorie et même mois', () => {
    const saved = { id: 'b2', category: 'groceries', limit: 350, month: '2026-12' } as MonthlyBudget
    expect(upsertMonthlyBudgetInList(list, saved)).toEqual([saved])
  })

  it('ajoute un nouveau budget en tête', () => {
    const saved = { id: 'b3', category: 'groceries', limit: 200, month: '2027-01' } as MonthlyBudget
    expect(upsertMonthlyBudgetInList(list, saved)).toEqual([saved, ...list])
  })
})
