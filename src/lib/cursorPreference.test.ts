import { describe, expect, it } from 'vitest'

import { CURSOR_OPTIONS, toCursorId } from './cursorPreference'

describe('toCursorId', () => {
  it('accepte les identifiants connus', () => {
    expect(toCursorId('gauntlet')).toBe('gauntlet')
    expect(toCursorId('coin')).toBe('coin')
    expect(toCursorId('default')).toBe('default')
  })

  it('rejette le reste', () => {
    expect(toCursorId('kitchen')).toBeNull()
    expect(toCursorId(null)).toBeNull()
    expect(toCursorId(undefined)).toBeNull()
  })

  it('propose le curseur signature en premier', () => {
    expect(CURSOR_OPTIONS[0]?.id).toBe('gauntlet')
  })
})
