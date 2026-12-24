import { describe, expect, it, vi } from 'vitest'

import type { Transaction } from '../types/budget'
import { createMovementSaver, withAmounts, type SavedMovement } from './movementSaver'

const deposit: Transaction = {
  id: 'provisoire',
  title: 'Vélo',
  amount: 50,
  type: 'expense',
  category: 'savings',
  accountId: 'a1',
  date: '2026-12-24',
}
const saved: SavedMovement = {
  status: 'saved', transaction: deposit, accounts: { a1: 950 }, debts: {}, goals: {}, funds: {},
}
const lost = new TypeError('Failed to fetch')

function setup(answers: (SavedMovement | Error | { code: string })[]) {
  let count = 0
  const ids: string[] = []
  const send = vi.fn(async (_: string, id: string) => {
    ids.push(id)
    const answer = answers.shift()
    if (answer && 'status' in answer) return answer
    throw answer
  })
  return { ids, send, saver: createMovementSaver({ send, newId: () => `id-${(count += 1)}`, pause: async () => {} }) }
}

describe('enregistrement d’un mouvement et de ses soldes', () => {
  it('renvoie la même demande quand la réponse se perd', async () => {
    const { ids, saver } = setup([lost, saved])
    expect(await saver.create('moi', deposit)).toEqual(saved)
    expect(ids).toEqual(['id-1', 'id-1'])
  })

  it('garde l’identifiant si la personne revalide le même formulaire après un échec', async () => {
    const { ids, saver } = setup([lost, lost, lost, { ...saved, status: 'already' }, saved])
    await expect(saver.create('moi', deposit)).rejects.toBe(lost)
    await saver.create('moi', deposit)
    await saver.create('moi', deposit)
    expect(ids).toEqual(['id-1', 'id-1', 'id-1', 'id-1', 'id-2'])
  })

  it('ne réessaie pas un refus de la base', async () => {
    const { send, saver } = setup([{ code: '23502' }])
    await expect(saver.create('moi', deposit)).rejects.toEqual({ code: '23502' })
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('rend null sans la migration, et ne redemande plus', async () => {
    const { send, saver } = setup([{ code: 'PGRST202' }])
    expect(await saver.create('moi', deposit)).toBeNull()
    expect(await saver.save('moi', 'x', 'delete', null)).toBeNull()
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('reporte les montants de la base sans toucher au reste', () => {
    const list = [{ id: 'a1', balance: 1000 }, { id: 'a2', balance: 5 }]
    expect(withAmounts(list, 'balance', { a1: 950 })).toEqual([{ id: 'a1', balance: 950 }, list[1]])
    expect(withAmounts(list, 'balance', {})).toBe(list)
  })
})
