import { describe, expect, it } from 'vitest'

import {
  DEDUPE_WINDOW_MS,
  MAX_PER_SESSION,
  createThrottleState,
  fromConsoleArgs,
  isExpected,
  shouldReport,
} from './errorThrottle'

const T0 = 1_000_000

describe('shouldReport — anti-doublon', () => {
  it('laisse passer une première erreur', () => {
    expect(shouldReport(createThrottleState(), 'Boom', T0)).toBe(true)
  })

  it('bloque le même message dans la minute', () => {
    const state = createThrottleState()
    shouldReport(state, 'Boom', T0)
    expect(shouldReport(state, 'Boom', T0 + 1000)).toBe(false)
    expect(shouldReport(state, 'Boom', T0 + DEDUPE_WINDOW_MS - 1)).toBe(false)
  })

  it('laisse repasser le même message après la fenêtre', () => {
    const state = createThrottleState()
    shouldReport(state, 'Boom', T0)
    expect(shouldReport(state, 'Boom', T0 + DEDUPE_WINDOW_MS)).toBe(true)
  })

  it('ne confond pas deux messages différents', () => {
    const state = createThrottleState()
    shouldReport(state, 'Boom', T0)
    expect(shouldReport(state, 'Patatras', T0)).toBe(true)
  })
})

describe('shouldReport — plafond par session', () => {
  it('se tait au-delà du plafond', () => {
    const state = createThrottleState()
    for (let i = 0; i < MAX_PER_SESSION; i += 1) {
      expect(shouldReport(state, `Erreur ${i}`, T0)).toBe(true)
    }
    expect(shouldReport(state, 'Une de trop', T0)).toBe(false)
  })

  it('résiste à un composant qui plante en boucle', () => {
    // Le cas qui remplirait la base : la même erreur, mille fois, très vite.
    const state = createThrottleState()
    let envoyees = 0
    for (let i = 0; i < 1000; i += 1) {
      if (shouldReport(state, 'Boucle infernale', T0 + i)) envoyees += 1
    }
    expect(envoyees).toBe(1)
  })

  it('reste borné même avec mille messages tous différents', () => {
    const state = createThrottleState()
    let envoyees = 0
    for (let i = 0; i < 1000; i += 1) {
      if (shouldReport(state, `Erreur ${i}`, T0)) envoyees += 1
    }
    expect(envoyees).toBe(MAX_PER_SESSION)
  })
})

describe('fromConsoleArgs', () => {
  it("prend l'Error et le texte qui la précède comme contexte", () => {
    const error = new Error('Failed to fetch')
    expect(fromConsoleArgs(['Erreur lors de la sauvegarde :', error])).toEqual({
      error,
      context: 'Erreur lors de la sauvegarde',
    })
  })

  it("garde l'Error seule quand il n'y a pas de texte", () => {
    const error = new Error('Boom')
    expect(fromConsoleArgs([error])).toEqual({ error })
  })

  it('assemble les textes quand il n’y a pas d’Error', () => {
    expect(fromConsoleArgs(['Synchro', 'impossible'])).toEqual({
      error: 'Synchro impossible',
    })
  })

  it('lit une erreur Supabase (objet avec message et code)', () => {
    expect(
      fromConsoleArgs(['Lecture impossible :', { message: 'JWT expired', code: 'PGRST301' }]),
    ).toEqual({ error: 'JWT expired (PGRST301)', context: 'Lecture impossible' })
  })

  it('ignore un appel sans rien d’exploitable', () => {
    expect(fromConsoleArgs([{ code: 42 }, '   '])).toBeNull()
    expect(fromConsoleArgs([])).toBeNull()
  })
})

describe('isExpected', () => {
  it('écarte ce que la personne voit déjà expliqué', () => {
    expect(isExpected('Erreur authentification — Invalid login credentials', true)).toBe(true)
    expect(isExpected('Invalid Refresh Token: Refresh Token Not Found', true)).toBe(true)
    expect(isExpected('getSubscription — AbortError: Failed to fetch (compte injoignable)', true)).toBe(true)
  })

  it('écarte les coupures de réseau hors ligne seulement', () => {
    expect(isExpected('TypeError: Failed to fetch', false)).toBe(true)
    expect(isExpected('TypeError: Failed to fetch', true)).toBe(false)
    expect(isExpected('Failed to fetch dynamically imported module: /assets/X.js', true)).toBe(false)
  })

  it('garde les vraies erreurs, même hors ligne', () => {
    expect(isExpected("Cannot read properties of undefined (reading 'x')", false)).toBe(false)
    expect(isExpected('invalid input syntax for type integer: "25.35" (22P02)', true)).toBe(false)
  })
})
