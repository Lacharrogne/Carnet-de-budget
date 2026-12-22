import { describe, expect, it } from 'vitest'
import { repeatTarget, shareOfValue, snapToStep, valueAtShare } from './sliderValues'

describe('valeurs des curseurs', () => {
  it('cale sur des valeurs rondes et garde les deux bouts atteignables', () => {
    expect(snapToStep(63.7, 0, 100, 5)).toBe(65)
    expect(snapToStep(3, 1, 12, 5)).toBe(5)
    expect(snapToStep(-4, 0, 100, 5)).toBe(0)
    expect(snapToStep(182, 0, 182, 5)).toBe(182)
    expect(snapToStep(0.3, 0, 1, 0.1)).toBe(0.3)
  })

  it('retrouve la valeur à partir de sa place, piste courbe comprise', () => {
    for (const curve of [1, 1.6]) {
      for (const value of [0, 7, 45, 240]) {
        expect(valueAtShare(shareOfValue(value, 0, 240, curve), 0, 240, curve)).toBeCloseTo(value)
      }
    }
    expect(shareOfValue(5, 5, 5)).toBe(0)
  })

  it('accélère quand on garde le bouton appuyé sur une longue plage', () => {
    expect(repeatTarget(42, 1, 1, 2, 200)).toBe(43)
    expect(repeatTarget(42, 1, 1, 12, 200)).toBe(45)
    expect(repeatTarget(42, -1, 1, 12, 200)).toBe(40)
    expect(repeatTarget(4, 1, 1, 12, 11)).toBe(5)
  })
})
