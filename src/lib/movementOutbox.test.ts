import { beforeEach, describe, expect, it } from 'vitest'

import { createMovementOutbox, withWaitingBalances } from './movementOutbox'
import type { Account, Transaction } from '../types/budget'

const USER = 'moi'
let balances: Record<string, number>
let rows: Transaction[]
let stored: Map<string, string>
/** Numéro de l'écriture qui échoue, avant ou après avoir été faite. */
let failure: { at: number; when: 'avant' | 'après' } | null
let writes: number

const cut = () => {
  throw new TypeError('Failed to fetch')
}
async function attempt<T>(run: () => T): Promise<T> {
  writes += 1
  const fails = failure?.at === writes
  if (fails && failure?.when === 'avant') cut()
  const value = run()
  if (fails) cut()
  return value
}

const open = () =>
  createMovementOutbox({
    storage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => void stored.set(key, value),
      removeItem: (key) => void stored.delete(key),
    },
    insert: (_owner, transaction) =>
      attempt(() => {
        if (transaction.accountId === 'inconnu') throw { code: '23503' }
        if (rows.some((row) => row.id === transaction.id)) throw { code: '23505' }
        rows.push(transaction)
      }),
    readAccounts: async () => Object.entries(balances).map(([id, balance]) => ({ id, balance })),
    changeBalance: (id, from, to) =>
      attempt(() => {
        if (balances[id] !== from) return false
        balances[id] = to
        return true
      }),
  })

const expense = (id: string, amount: number, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  title: 'Courses',
  amount,
  type: 'expense',
  category: 'groceries' as Transaction['category'],
  accountId: 'courant',
  date: '2026-12-23',
  ...extra,
})

beforeEach(() => {
  balances = { courant: 100, livret: 50 }
  rows = []
  stored = new Map()
  failure = null
  writes = 0
})

describe('createMovementOutbox', () => {
  it('envoie un mouvement et son solde', async () => {
    const outbox = open()
    outbox.add(USER, USER, expense('a', 12.5))
    const result = await outbox.flush(USER)
    expect(result.saved).toHaveLength(1)
    expect(balances.courant).toBe(87.5)
    expect(outbox.list(USER)).toEqual([])
  })

  // Un virement fait trois écritures : la ligne, puis deux soldes.
  for (const at of [1, 2, 3]) {
    for (const when of ['avant', 'après'] as const) {
      it(`coupure ${when} l’écriture ${at} : rien n’est compté deux fois`, async () => {
        const first = open()
        first.add(USER, USER, expense('v', 30, { type: 'transfer', toAccountId: 'livret' }))
        failure = { at, when }
        expect((await first.flush(USER)).error).toBeInstanceOf(TypeError)
        failure = null
        // L'appli a été fermée entre-temps.
        const result = await open().flush(USER)
        expect(result.saved).toHaveLength(1)
        expect(rows).toHaveLength(1)
        expect(balances).toEqual({ courant: 70, livret: 80 })
        expect(open().list(USER)).toEqual([])
      })
    }
  }

  it('repart du solde à jour si quelqu’un d’autre a dépensé entre-temps', async () => {
    const outbox = open()
    outbox.add(USER, USER, expense('a', 10))
    balances.courant = 60
    await outbox.flush(USER)
    expect(balances.courant).toBe(50)
  })

  it('signale un doute au lieu de deviner', async () => {
    const outbox = open()
    outbox.add(USER, USER, expense('a', 10))
    failure = { at: 2, when: 'après' }
    await outbox.flush(USER)
    balances.courant = 40
    failure = null
    const result = await outbox.flush(USER)
    expect(result.doubtful).toHaveLength(1)
    expect(balances.courant).toBe(40)
  })

  it('un refus de la base ne bloque pas les suivants', async () => {
    const outbox = open()
    outbox.add(USER, USER, expense('a', 10, { accountId: 'inconnu' }))
    outbox.add(USER, USER, expense('b', 5))
    const result = await outbox.flush(USER)
    expect(result.refused).toHaveLength(1)
    expect(rows.map((row) => row.id)).toEqual(['b'])
    expect(outbox.list(USER)).toHaveLength(1)
    expect(outbox.remove(USER, 'a')).toBe(true)
  })

  it('se corrige et se retire tant que l’envoi n’a pas commencé', async () => {
    const outbox = open()
    outbox.add(USER, USER, expense('a', 10))
    expect(outbox.replace(USER, expense('a', 20))).toBe(true)
    failure = { at: 1, when: 'après' }
    await outbox.flush(USER)
    expect(outbox.replace(USER, expense('a', 30))).toBe(false)
    expect(outbox.remove(USER, 'a')).toBe(false)
    await outbox.flush(USER)
    expect(balances.courant).toBe(80)
  })
})

describe('withWaitingBalances', () => {
  const account = { id: 'courant', balance: 100 } as Account

  it('ajoute ce qui attend, sans recompter ce qui est déjà écrit', async () => {
    const outbox = open()
    outbox.add(USER, USER, expense('a', 10))
    expect(withWaitingBalances([account], outbox.list(USER))[0].balance).toBe(90)
    failure = { at: 2, when: 'après' }
    await outbox.flush(USER)
    // Le solde relu en base contient déjà la dépense.
    expect(
      withWaitingBalances([{ ...account, balance: balances.courant }], outbox.list(USER))[0].balance,
    ).toBe(90)
  })
})

describe('échéance confirmée sur deux appareils', () => {
  it('ne touche pas au solde quand le mouvement existe déjà', async () => {
    rows = [expense('loyer-12', 30)]
    balances.courant = 70
    const outbox = open()
    outbox.add(USER, USER, expense('loyer-12', 30))
    const result = await outbox.flush(USER)
    expect(result.duplicates).toHaveLength(1)
    expect(balances.courant).toBe(70)
    expect(rows).toHaveLength(1)
    expect(outbox.list(USER)).toEqual([])
  })

  it('ignore un second appui avant l’envoi', async () => {
    const outbox = open()
    outbox.add(USER, USER, expense('loyer-12', 30))
    outbox.add(USER, USER, expense('loyer-12', 30))
    await outbox.flush(USER)
    expect(balances.courant).toBe(70)
    expect(rows).toHaveLength(1)
  })
})
