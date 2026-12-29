import { describe, expect, it } from 'vitest'
import { categoriesFor, fittingCategory } from './movementCategories'

const ids = (...args: Parameters<typeof categoriesFor>) => categoriesFor(...args).map(({ id }) => id)

describe('categoriesFor', () => {
  it('une dépense ne propose jamais « Revenus »', () => {
    expect(ids('expense')).not.toContain('salary')
    expect(ids('expense')).toHaveLength(12)
  })

  it('un revenu ne propose que des catégories de revenu', () => {
    expect(ids('income')).toEqual(['salary', 'savings', 'investment', 'other'])
  })

  it('un remboursement propose les catégories de dépense', () => {
    expect(ids('income', { isRefund: true })).toEqual([
      'groceries', 'housing', 'transport', 'leisure', 'health', 'subscriptions', 'restaurant', 'shopping',
    ])
  })

  it('un mouvement déjà noté garde sa catégorie', () => {
    expect(ids('expense', { keep: 'salary' })).toContain('salary')
    expect(ids('income', { keep: 'housing' })).toEqual(['salary', 'housing', 'savings', 'investment', 'other'])
  })
})

it('fittingCategory ne remplace que ce qui ne convient pas', () => {
  expect(fittingCategory('expense', 'groceries')).toBe('groceries')
  expect(fittingCategory('expense', 'salary')).toBe('other')
  expect(fittingCategory('income', 'shopping')).toBe('shopping')
  expect(fittingCategory('income', 'debt')).toBe('salary')
})
