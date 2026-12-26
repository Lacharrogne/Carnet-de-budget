import { describe, expect, it } from 'vitest'
import { findKnownRows } from './csvImport'
import { partTitle, restAfterParts, splitProblem, withoutSavedPart, type SplitPart } from './splitMovement'

const part = (id: string, amount: string): SplitPart => ({ id, category: 'shopping', amount })
const name = () => 'Shopping'

describe('ticket réparti', () => {
  it('laisse le reste à la catégorie principale, au centime', () => {
    expect(restAfterParts(80, [part('a', '25,10'), part('b', '4,20')])).toBe(50.7)
    expect(restAfterParts(80, [part('a', '')])).toBe(80)
  })

  it('refuse une ligne vide ou un total dépassé', () => {
    expect(splitProblem(80, [], name)).toBe('')
    expect(splitProblem(80, [part('a', '25')], name)).toBe('')
    expect(splitProblem(80, [part('a', '')], name)).toContain('Shopping')
    expect(splitProblem(80, [part('a', '-5')], name)).toContain('Shopping')
    expect(splitProblem(80, [part('a', '80')], name)).toContain('total')
  })

  it('après un échec, ne garde que ce qui n’est pas encore noté', () => {
    const values = { amount: '80', parts: [part('a', '25,10'), part('b', '4')] }
    expect(withoutSavedPart(values, 'a')).toEqual({ amount: '54,90', parts: [part('b', '4')] })
  })

  it('reconnaît le ticket entier dans un relevé réimporté', () => {
    const noted = (title: string, amount: number) => ({ id: title, title, amount, accountId: 'a', date: '2026-12-10', type: 'expense' as const })
    const row = { index: 1, date: '2026-12-10', amount: 80, type: 'expense' }
    const ticket = [noted('Carrefour', 55), noted(partTitle('Carrefour', 'Shopping'), 25)]
    expect(findKnownRows([row, { ...row, index: 2 }], ticket, 'a')).toEqual(new Set([1]))
    expect(findKnownRows([row], [ticket[0], noted('Boulangerie', 25)], 'a').size).toBe(0)
    // Les morceaux ne cachent pas une autre dépense du même montant.
    expect(findKnownRows([{ ...row, amount: 25 }], ticket, 'a').size).toBe(0)
    expect(findKnownRows([row], ticket, 'b').size).toBe(0)
  })
})
