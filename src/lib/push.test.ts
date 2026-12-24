import { describe, expect, it } from 'vitest'

import { decideSupport, decodeKey } from './push'

const phone = { hasPush: true, isIos: false, isInstalled: false, permission: 'default' }

describe('ce que permet l’appareil', () => {
  it('accepte un navigateur qui sait recevoir', () => {
    expect(decideSupport(phone)).toBe('ready')
    expect(decideSupport({ ...phone, permission: 'granted' })).toBe('ready')
  })

  it('demande d’abord l’installation sur iPhone', () => {
    expect(decideSupport({ ...phone, isIos: true, hasPush: false })).toBe('install-first')
    expect(decideSupport({ ...phone, isIos: true, isInstalled: true })).toBe('ready')
  })

  it('signale un blocage, et ne propose rien si c’est impossible', () => {
    expect(decideSupport({ ...phone, permission: 'denied' })).toBe('blocked')
    expect(decideSupport({ ...phone, hasPush: false })).toBe('none')
    // iPhone trop ancien, même installé.
    expect(decideSupport({ ...phone, hasPush: false, isIos: true, isInstalled: true })).toBe('none')
  })
})

it('lit une clé au format base64url', () => {
  expect([...decodeKey('-_8B')]).toEqual([251, 255, 1])
})
