import { describe, expect, it, vi } from 'vitest'

import { PAGE_SIZE, readAllRows } from './readAllRows'

const table = (size: number) => Array.from({ length: size }, (_, id) => ({ id }))
const reader = (rows: { id: number }[]) =>
  vi.fn(async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }))

describe('readAllRows', () => {
  it('lit une petite liste en une fois', async () => {
    const read = reader(table(12))
    expect(await readAllRows(read)).toHaveLength(12)
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('va au-delà de la première page', async () => {
    const rows = table(PAGE_SIZE * 2 + 3)
    expect(await readAllRows(reader(rows))).toEqual(rows)
  })

  it('s’arrête aussi quand la dernière page est pleine', async () => {
    expect(await readAllRows(reader(table(PAGE_SIZE)))).toHaveLength(PAGE_SIZE)
  })

  it('ne compte pas deux fois une ligne décalée par un ajout', async () => {
    const rows = table(PAGE_SIZE + 5)
    const read = async (from: number, to: number) => {
      const data = rows.slice(from, to + 1)
      if (from === 0) rows.unshift({ id: -1 })
      return { data, error: null }
    }
    const ids = (await readAllRows(read)).map((row) => row.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain(PAGE_SIZE + 4)
  })

  it('garde les lignes sans identifiant', async () => {
    expect(await readAllRows(async () => ({ data: [{ a: 1 }, { a: 1 }], error: null }))).toHaveLength(2)
  })

  it('échoue en entier si une page échoue', async () => {
    const rows = table(PAGE_SIZE)
    const read = async (from: number) =>
      from === 0 ? { data: rows, error: null } : { data: null, error: new Error('coupure') }
    await expect(readAllRows(read)).rejects.toThrow('coupure')
  })
})
