import { describe, expect, it } from 'vitest'

import type { Account, RecurringPayment } from '../types/budget'
import { getClosingProblem, isClosed, openAccounts } from './closedAccounts'

const account = (id: string, balance = 0, closedAt: string | null = null): Account => ({
  id, name: id, type: 'current', balance, emoji: '🏦', colorClass: '', holder: '', closedAt,
})
const payment = (title: string, accountId: string, isActive = true): RecurringPayment => ({
  id: title, title, amount: 10, category: 'other', accountId, dayOfMonth: 1, isActive, type: 'expense',
})

describe('comptes clôturés', () => {
  it('ne sont plus proposés, sauf pour le mouvement en cours de modification', () => {
    const list = [account('a'), account('b', 0, '2026-12-23T10:00:00Z')]
    expect(openAccounts(list).map((item) => item.id)).toEqual(['a'])
    expect(openAccounts(list, ['b', undefined]).map((item) => item.id)).toEqual(['a', 'b'])
  })

  it('un compte sans date est ouvert', () => {
    expect(isClosed({ ...account('a'), closedAt: undefined })).toBe(false)
  })

  it('refuse la clôture tant qu’il reste de l’argent ou un découvert', () => {
    expect(getClosingProblem(account('a', 12), [])).toContain('à 0.')
    expect(getClosingProblem(account('a', -0.01), [])).toContain('à 0.')
    expect(getClosingProblem(account('a', 0.0000001), [])).toBe('')
  })

  it('refuse tant qu’une charge active l’utilise, et la nomme', () => {
    const list = [payment('Loyer', 'a'), payment('Vieux', 'a', false), payment('Autre', 'b')]
    const problem = getClosingProblem(account('a'), list)
    expect(problem).toContain('Loyer')
    expect(problem).not.toContain('Vieux')
    expect(getClosingProblem(account('a'), list.slice(1))).toBe('')
  })
})
