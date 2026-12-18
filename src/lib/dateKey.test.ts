import { describe, expect, it } from 'vitest'

import { localDateKey } from './dateKey'

describe('localDateKey', () => {
  it('garde le jour local juste après minuit', () => {
    expect(localDateKey(new Date(2026, 11, 18, 0, 30))).toBe('2026-12-18')
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})
