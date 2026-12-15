import { describe, expect, it } from 'vitest'
import { parseTransactionPrefill } from './transactionPrefill'

const parse = (query: string) => parseTransactionPrefill(new URLSearchParams(query))

describe('parseTransactionPrefill', () => {
  it('lit une dépense de courses complète', () => {
    expect(
      parse('titre=Courses&montant=54.2&categorie=groceries&note=Semaine%20du%2014'),
    ).toEqual({
      title: 'Courses',
      amount: '54,20',
      category: 'groceries',
      note: 'Semaine du 14',
    })
  })

  it('accepte la virgule décimale', () => {
    expect(parse('titre=Courses&montant=12,5')?.amount).toBe('12,50')
  })

  it('ignore un montant invalide, négatif ou démesuré', () => {
    expect(parse('titre=A&montant=-3')?.amount).toBe('')
    expect(parse('titre=A&montant=abc')?.amount).toBe('')
    expect(parse('titre=A&montant=0')?.amount).toBe('')
    expect(parse('titre=A&montant=999999')?.amount).toBe('')
    expect(parse('titre=A&montant=1e3')?.amount).toBe('')
  })

  it('refuse les catégories hors dépenses courantes', () => {
    expect(parse('titre=A&categorie=salary')?.category).toBe('other')
    expect(parse('titre=A&categorie=transfer')?.category).toBe('other')
    expect(parse('titre=A')?.category).toBe('other')
  })

  it('nettoie et tronque les textes', () => {
    const long = 'x'.repeat(300)
    const result = parse(`titre=${long}&note=${long}`)
    expect(result?.title).toHaveLength(80)
    expect(result?.note).toHaveLength(200)
    expect(parse('titre=%20%20Courses%0A%0Abio%20')?.title).toBe('Courses bio')
  })

  it('renvoie null sans titre ni montant', () => {
    expect(parse('')).toBeNull()
    expect(parse('categorie=groceries&note=rien')).toBeNull()
  })
})
