import { describe, expect, it } from 'vitest'
import { parseAmountFlexible, parseDateFlexible } from './csvImport'

describe('dates d’un relevé', () => {
  it('lit les écritures courantes', () => {
    expect(parseDateFlexible('05/12/2026')).toBe('2026-12-05')
    expect(parseDateFlexible('5.1.26')).toBe('2026-01-05')
    expect(parseDateFlexible('2026-02-28T10:00')).toBe('2026-02-28')
  })

  it('écarte un jour qui n’existe pas', () => {
    for (const raw of ['31/02/2026', '2026-13-01', '00/05/2026', '12/25/2026', '1/1/202']) expect(parseDateFlexible(raw)).toBeNull()
    expect(parseDateFlexible('29/02/2028')).toBe('2028-02-29')
  })
})

describe('montants d’un relevé', () => {
  it('garde les centimes', () => {
    expect(parseAmountFlexible('-1 234,56 €')).toBe(-1234.56)
    expect(parseAmountFlexible('abc')).toBeNull()
  })
})
