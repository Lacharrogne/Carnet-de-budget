import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createOfflineAccess, tableOf } from './offlineAccess'

const URL_BASE = 'https://demo.supabase.co'
const session = JSON.stringify({ access_token: 'jeton', user: { id: 'a' } })
let stored: string | null
let respond: () => Promise<Response>
let boxes: Map<string, Map<string, Response>>

const access = () =>
  createOfflineAccess({
    url: URL_BASE,
    key: 'cle',
    storage: () => ({ getItem: () => stored }),
    copies: ['recipes'],
  })
const get = (table: string, token = 'jeton') =>
  access().fetch(`${URL_BASE}/rest/v1/${table}?select=*`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  })
const offline = () => Promise.reject(new TypeError('Load failed'))

beforeEach(() => {
  stored = session
  boxes = new Map()
  respond = async () => new Response('[1]')
  vi.stubGlobal('fetch', () => respond())
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('caches', {
    open: async (name: string) => {
      const box = boxes.get(name) ?? new Map<string, Response>()
      boxes.set(name, box)
      return {
        match: async (key: string) => box.get(key)?.clone(),
        put: async (key: string, value: Response) => void box.set(key, value),
      }
    },
    delete: async (name: string) => boxes.delete(name),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('createOfflineAccess', () => {
  it('reconnaît la table', () => {
    expect(tableOf(`${URL_BASE}/rest/v1/recipes?select=*`)).toBe('recipes')
    expect(tableOf(`${URL_BASE}/auth/v1/token`)).toBe(null)
  })

  it('ressert la dernière lecture sans réseau', async () => {
    await get('recipes')
    await new Promise((resolve) => setTimeout(resolve, 5))
    respond = offline
    expect(await (await get('recipes')).text()).toBe('[1]')
  })

  it('ne sert jamais de copie pour les autres tables', async () => {
    await get('accounts')
    respond = offline
    await expect(get('accounts')).rejects.toThrow('Load failed')
  })

  it('bloque une lecture anonyme alors que la personne est connectée', async () => {
    respond = async () => new Response('[]')
    await expect(get('accounts', 'cle')).rejects.toThrow('session à renouveler')
    stored = null
    expect(await (await get('accounts', 'cle')).text()).toBe('[]')
  })

  it('ne mélange pas les copies de deux personnes', async () => {
    await get('recipes')
    await new Promise((resolve) => setTimeout(resolve, 5))
    stored = JSON.stringify({ access_token: 'autre', user: { id: 'b' } })
    respond = offline
    await expect(get('recipes')).rejects.toThrow('Load failed')
  })
  it('sans réseau, rend la main sans que la lecture soit retentée', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    respond = offline
    await expect(get('accounts')).rejects.toMatchObject({
      name: 'AbortError',
      message: 'Failed to fetch (compte injoignable)',
    })
  })
})
