import { describe, expect, it } from 'vitest'

import type { Account, SavingGoal, Transaction } from '../types/budget'
import { floorProblem } from './accountFloor'
import { cents } from './amounts'
import { getNetWorth, getSetAside } from './netWorth'
import { buildRelease, getMainAccountId, getSavingSources, savedBy, totalOf, type ReleaseChoice } from './savings'
import { sumIncome, sumSpent } from './spending'
import {
  getSavingGoalAmountUpdatesForTransaction,
  getTransactionBalanceUpdates,
  reverseBalanceUpdates,
  type BalanceUpdate,
} from './transactionEffects'

const DATE = '2026-12-31'

/** Un carnet en mémoire, avec les calculs que l'appli utilise vraiment. */
function openBook(balances: Record<string, [Account['type'], number]>, typed = 0, target = 500) {
  let accounts = Object.entries(balances).map(([id, [type, balance]]) => ({ id, name: id, type, balance }) as Account)
  let goals = [{ id: 'g1', title: 'Voyage', targetAmount: target, currentAmount: typed } as SavingGoal]
  let transactions: Transaction[] = []
  let next = 0
  const newId = () => `m${(next += 1)}`

  function change(updates: BalanceUpdate[], saved: number) {
    const problem = floorProblem(accounts, updates)
    if (problem) return problem
    for (const { accountId, amount } of updates) {
      accounts = accounts.map((item) => (item.id === accountId ? { ...item, balance: cents(item.balance + amount) } : item))
    }
    goals = goals.map((goal) => ({ ...goal, currentAmount: cents(goal.currentAmount + saved) }))
    return ''
  }
  const savedIn = (move: Transaction, mode: 'apply' | 'reverse') =>
    getSavingGoalAmountUpdatesForTransaction(move, mode).reduce((total, { amount }) => total + amount, 0)
  function add(move: Transaction) {
    const problem = change(getTransactionBalanceUpdates(move), savedIn(move, 'apply'))
    if (!problem) transactions = [move, ...transactions]
    return problem
  }

  return {
    netWorth: () => getNetWorth(accounts, [], [], getSetAside(accounts, transactions, goals, [])).net,
    balance: (id: string) => accounts.find((item) => item.id === id)!.balance,
    saved: () => goals[0]?.currentAmount,
    moves: () => transactions,
    sources: () => getSavingSources(goals[0], transactions),
    deposit: (accountId: string, amount: number, date = DATE) =>
      add({
        id: newId(), title: 'Mise de côté Voyage', amount, type: 'expense', category: 'savings', accountId, date,
        note: '', isRecurring: false, linkedSavingGoalId: 'g1',
      }),
    cancel(id: string) {
      const move = transactions.find((item) => item.id === id)!
      const problem = change(reverseBalanceUpdates(getTransactionBalanceUpdates(move)), savedIn(move, 'reverse'))
      if (!problem) transactions = transactions.filter((item) => item !== move)
      return problem
    },
    release(choice: ReleaseChoice, isDeleted: boolean) {
      const sources = getSavingSources(goals[0], transactions)
      const moves = buildRelease({ kind: 'goal', item: goals[0], sources, choice, date: DATE, newId })
      for (const move of moves) expect(add(move)).toBe('')
      if (!isDeleted) return
      goals = []
      transactions = transactions.map((move) => ({ ...move, linkedSavingGoalId: undefined, savingRef: 'g1' }))
    },
  }
}

describe('patrimoine et épargne', () => {
  const open = () => openBook({ courant: ['current', 1000], livret: ['savings', 300] })

  it('un versement puis son annulation ne changent pas le patrimoine', () => {
    const book = open()
    expect(book.deposit('livret', 200)).toBe('')
    expect([book.netWorth(), book.balance('livret'), book.saved()]).toEqual([1300, 100, 200])
    expect(book.cancel(book.moves()[0].id)).toBe('')
    expect([book.netWorth(), book.balance('livret'), book.saved()]).toEqual([1300, 300, 0])
  })

  it('supprimer l’objectif rend l’argent aux comptes d’origine', () => {
    const book = open()
    book.deposit('livret', 300)
    book.deposit('courant', 200)
    expect(totalOf(book.sources())).toBe(500)
    book.release({ to: 'origin' }, true)
    expect([book.netWorth(), book.balance('livret'), book.balance('courant')]).toEqual([1300, 300, 1000])
    expect(book.moves().filter(({ type }) => type === 'income')).toHaveLength(2)
    expect(book.moves().every(({ savingRef }) => savingRef === 'g1')).toBe(true)
  })

  it('le remettre sur un autre compte ne change pas non plus le patrimoine', () => {
    const book = open()
    book.deposit('livret', 300)
    book.release({ to: 'account', accountId: 'courant' }, true)
    expect([book.netWorth(), book.balance('livret'), book.balance('courant')]).toEqual([1300, 0, 1300])
  })

  it('dépensé : le patrimoine baisse une fois, du prix de l’achat', () => {
    const book = open()
    book.deposit('livret', 300)
    book.release({ to: 'spent', accountId: 'livret', category: 'leisure' }, true)
    expect([book.netWorth(), book.balance('livret')]).toEqual([1000, 0])
    // Le mois compte 300 € de loisirs : ni 600 € de dépenses, ni 300 € de revenus.
    expect([sumSpent(book.moves()), sumIncome(book.moves())]).toEqual([300, 0])
  })

  it('utiliser l’argent garde l’objectif, vidé de ce qui venait d’un compte', () => {
    const book = openBook({ courant: ['current', 1000] }, 100)
    book.deposit('courant', 400)
    book.release({ to: 'origin' }, false)
    expect([book.netWorth(), book.saved(), book.sources()]).toEqual([1000, 100, []])
  })

  it('l’argent « déjà mis de côté » dort encore sur un compte : il n’est jamais rendu', () => {
    const book = openBook({ courant: ['current', 1000] }, 500)
    expect(book.sources()).toEqual([])
    book.release({ to: 'origin' }, true)
    expect([book.netWorth(), book.moves()]).toEqual([1000, []])
  })

  it('un livret de 300 € refuse un versement de 500 €', () => {
    const book = open()
    expect(book.deposit('livret', 500)).toMatch(/300,00.*ne peut pas passer sous zéro/)
    expect([book.balance('livret'), book.saved(), book.moves()]).toEqual([300, 0, []])
    expect(book.deposit('courant', 1200)).toBe('')
    expect([book.balance('courant'), book.netWorth()]).toEqual([-200, 1300])
  })

  it('tient sur 300 suites d’opérations au hasard, au centime', () => {
    let seed = 7
    const random = (max: number) => (seed = (seed * 16807) % 2147483647) % max
    for (let run = 0; run < 300; run += 1) {
      const book = openBook(
        { courant: ['current', cents(random(90000) / 100)], livret: ['savings', cents(random(90000) / 100)], poche: ['cash', cents(random(9000) / 100)] },
        random(2) * 50,
      )
      const ids = ['courant', 'livret', 'poche']
      const before = book.netWorth()
      for (let step = 0; step < 12; step += 1) {
        const action = random(6)
        const deposits = book.moves()
        if (action < 4) book.deposit(ids[random(3)], cents((random(40000) + 1) / 100), `2026-12-${10 + random(20)}`)
        else if (action === 4 && deposits.length > 0) {
          const move = deposits[random(deposits.length)]
          // La base refuse d'annuler un versement déjà rendu (`epargne_rendue`).
          const left = deposits.reduce((total, item) => total + savedBy(item), 0)
          if (cents(left - savedBy(move)) >= 0) book.cancel(move.id)
        } else book.release(random(2) ? { to: 'origin' } : { to: 'account', accountId: ids[random(3)] }, false)
        expect(book.netWorth()).toBe(before)
        expect(Math.min(book.balance('livret'), book.balance('poche'))).toBeGreaterThanOrEqual(0)
      }
      book.release(random(2) ? { to: 'origin' } : { to: 'account', accountId: ids[random(3)] }, true)
      expect(book.netWorth()).toBe(before)
    }
  })
})

describe('compte où noter l’achat', () => {
  const account = (id: string, closedAt?: string) => ({ id, closedAt }) as Account
  it('le plus gros compte d’origine encore ouvert, sinon un compte ouvert', () => {
    const sources = [{ accountId: 'a', amount: 50 }, { accountId: 'b', amount: 80 }]
    expect(getMainAccountId(sources, [account('a'), account('b')])).toBe('b')
    expect(getMainAccountId(sources, [account('a'), account('b', DATE)])).toBe('a')
    expect(getMainAccountId(sources, [account('c')])).toBe('c')
    expect(getMainAccountId(sources, [])).toBe('')
  })
})
