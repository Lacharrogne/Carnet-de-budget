import { describe, expect, it } from 'vitest'

import { formatReturn, getReturnRate } from './investmentsHelpers'

describe('performance d’un placement', () => {
  it('garde une décimale', () => {
    expect(formatReturn(getReturnRate(300, 270.5))).toBe('-9,8\u00a0%')
    expect(formatReturn(getReturnRate(300, 330))).toBe('+10\u00a0%')
    expect(formatReturn(getReturnRate(1000, 1042))).toBe('+4,2\u00a0%')
  })

  it('n’écrit jamais « -0 % », et ne divise pas par zéro', () => {
    expect(formatReturn(getReturnRate(10_000, 9_999))).toBe('0\u00a0%')
    expect(formatReturn(getReturnRate(0, 50))).toBe('0\u00a0%')
  })
})
