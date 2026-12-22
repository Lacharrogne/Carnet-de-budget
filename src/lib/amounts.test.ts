import { describe, expect, it } from 'vitest'
import { amountOf, amountStep, formatMonths, monthsToCover, roundCeiling } from './amounts'

describe('montants au curseur', () => {
  it('lit un montant tapé', () => {
    expect(amountOf('42,50')).toBe(42.5)
    expect(amountOf('1 200')).toBe(1200)
    expect(amountOf('')).toBeNull()
    expect(amountOf('abc')).toBeNull()
    expect(amountOf('-5')).toBeNull()
  })

  it('choisit une plage ronde et un cran qui va avec', () => {
    expect(roundCeiling(40)).toBe(100)
    expect(roundCeiling(312)).toBe(400)
    expect(roundCeiling(1240)).toBe(1500)
    expect(roundCeiling(1000)).toBe(1000)
    expect(amountStep(150)).toBe(1)
    expect(amountStep(800)).toBe(5)
    expect(amountStep(20_000)).toBe(100)
  })

  it('compte les mois restants', () => {
    expect(monthsToCover(1000, 100)).toBe(10)
    expect(monthsToCover(1001, 100)).toBe(11)
    expect(monthsToCover(0.3, 0.1)).toBe(3)
    expect(monthsToCover(1000, 0)).toBeNull()
    expect(monthsToCover(1000, null)).toBeNull()
  })

  it('écrit une durée en mois et en années', () => {
    expect(formatMonths(8)).toBe('8 mois')
    expect(formatMonths(12)).toBe('1 an')
    expect(formatMonths(27)).toBe('2 ans et 3 mois')
  })
})
