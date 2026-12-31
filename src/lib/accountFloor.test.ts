import { describe, expect, it } from 'vitest'

import type { Account, AccountType } from '../types/budget'
import { availableOn, floorProblem, typedBalanceProblem, withinAccount } from './accountFloor'

const account = (type: AccountType, balance: number, id = 'a') => ({ id, name: 'Livret A', type, balance }) as Account

describe('compte qui ne passe pas sous zéro', () => {
  it.each(['savings', 'cash'] as const)('%s : jusqu’à zéro, pas un centime de plus', (type) => {
    expect(floorProblem([account(type, 300)], [{ accountId: 'a', amount: -300 }])).toBe('')
    expect(floorProblem([account(type, 300)], [{ accountId: 'a', amount: -300.01 }])).not.toBe('')
  })

  it.each(['current', 'investment'] as const)('%s : le découvert reste possible', (type) => {
    expect(availableOn(account(type, 10))).toBeNull()
    expect(floorProblem([account(type, 10)], [{ accountId: 'a', amount: -300 }])).toBe('')
    expect(typedBalanceProblem(account(type, -5))).toBe('')
  })

  it('juge le total d’une modification, et laisse remonter un compte déjà négatif', () => {
    const updates = [{ accountId: 'a', amount: 200 }, { accountId: 'a', amount: -450 }]
    expect(floorProblem([account('savings', 300)], updates)).toBe('')
    expect(floorProblem([account('savings', -200)], [{ accountId: 'a', amount: 50 }])).toBe('')
    expect(floorProblem([account('savings', -200)], [{ accountId: 'a', amount: -1 }])).not.toBe('')
  })

  it('refuse un solde négatif tapé à la main, sauf s’il remonte', () => {
    expect(typedBalanceProblem(account('savings', -1))).not.toBe('')
    expect(typedBalanceProblem(account('savings', -100), account('savings', -200))).toBe('')
    expect(typedBalanceProblem(account('savings', -300), account('savings', -200))).not.toBe('')
    expect(typedBalanceProblem(account('savings', -200), account('current', -200))).not.toBe('')
  })

  it('ramène le montant proposé à ce qu’il y a sur le compte', () => {
    expect(withinAccount(account('savings', 300), '500')).toBe('300')
    expect(withinAccount(account('savings', 300), '120,50')).toBe('120,50')
    expect(withinAccount(account('savings', 0), '50')).toBe('')
    expect(withinAccount(account('current', 0), '50')).toBe('50')
  })
})
