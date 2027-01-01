import { describe, expect, it } from 'vitest'
import { amountOf, amountStep, amountText, cents, formatMonths, monthsToCover, parseAmount, parseDecimal, roundCeiling } from './amounts'

describe('montants au curseur', () => {
  it('lit un montant tapé', () => {
    expect(amountOf('42,50')).toBe(42.5)
    expect(amountOf('1 200')).toBe(1200)
    expect(amountOf('')).toBeNull()
    expect(amountOf('abc')).toBeNull()
    expect(amountOf('-5')).toBeNull()
  })

  it('arrondit au centime et accepte les milliers', () => {
    expect(parseAmount('12,345')).toBe(12.35)
    expect(parseAmount('1 234,56')).toBe(1234.56)
    expect(parseAmount('1.234,56')).toBe(1234.56)
    expect(parseAmount('1,234.56')).toBe(1234.56)
    expect(parseAmount('1,234,567.8')).toBe(1234567.8)
    expect(parseAmount('12,34.5')).toBeNaN()
    expect(parseAmount('12.5')).toBe(12.5)
    expect(parseAmount('-30,10')).toBe(-30.1)
    expect(parseAmount('')).toBe(0)
    expect(parseAmount('abc')).toBeNaN()
    expect(parseAmount('999 999 999')).toBe(999999999)
    expect(parseAmount('0612345678123')).toBeNaN()
    expect(cents(519.9 - 12.345)).toBe(507.55)
    expect(cents(0.1 + 0.2)).toBe(0.3)
    expect(cents(-5)).toBe(-5)
    expect(parseDecimal('3,125')).toBe(3.125)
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

describe('montant dans un champ de saisie', () => {
  it('écrit les centimes à la française, et se relit sans changer', () => {
    expect([45.3, 270.5, 300, 0, -12.05, 1234.5, 0.1 + 0.2].map(amountText)).toEqual([
      '45,30', '270,50', '300', '0', '-12,05', '1234,50', '0,30',
    ])
    for (const value of [45.3, 270.5, 0.07, 999999.99, -12.05]) expect(parseAmount(amountText(value))).toBe(value)
  })
})
