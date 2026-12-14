import { describe, expect, it } from 'vitest'

import { formatCurrency, formatOutflow } from './formatCurrency'

// Espace insécable fine (U+202F) ou normale selon le moteur : on la neutralise.
const plain = (value: string) => value.replace(/\s/g, ' ')

describe('formatCurrency', () => {
  it('formate un montant en euros à la française', () => {
    expect(plain(formatCurrency(1234.5))).toBe('1 234,50 €')
  })

  it('garde le signe d’un vrai montant négatif', () => {
    expect(plain(formatCurrency(-42))).toBe('-42,00 €')
  })

  it('n’affiche jamais « -0,00 € »', () => {
    expect(plain(formatCurrency(-0))).toBe('0,00 €')
    expect(plain(formatCurrency(-0.004))).toBe('0,00 €')
  })
})

describe('formatOutflow', () => {
  it('préfixe une sortie d’argent par un signe moins', () => {
    expect(plain(formatOutflow(42))).toBe('-42,00 €')
  })
  it('accepte un montant déjà négatif sans doubler le signe', () => {
    expect(plain(formatOutflow(-42))).toBe('-42,00 €')
  })
  it('affiche « 0,00 € » pour une sortie nulle', () => {
    expect(plain(formatOutflow(0))).toBe('0,00 €')
  })
})
