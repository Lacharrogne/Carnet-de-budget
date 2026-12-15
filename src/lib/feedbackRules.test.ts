import { describe, expect, it } from 'vitest'
import { buildFeedbackRow, sanitizeFeedbackPath, type FeedbackInput } from './feedbackRules'

const base: FeedbackInput = { kind: 'idea', rating: 4, message: '  Super carnet  ', contactEmail: '' }
const ctx = { app: 'budget' as const, userId: 'u1', path: '/transactions?montant=12#x' }

describe('buildFeedbackRow', () => {
  it('prépare une ligne propre', () => {
    expect(buildFeedbackRow(base, ctx)).toEqual({
      ok: true,
      row: {
        app: 'budget',
        user_id: 'u1',
        kind: 'idea',
        rating: 4,
        message: 'Super carnet',
        path: '/transactions',
        contact_email: null,
      },
    })
  })

  it('refuse un message vide ou trop long', () => {
    expect(buildFeedbackRow({ ...base, message: '   ' }, ctx)).toEqual({ ok: false, error: 'empty-message' })
    expect(buildFeedbackRow({ ...base, message: 'a'.repeat(4001) }, ctx)).toEqual({
      ok: false,
      error: 'message-too-long',
    })
  })

  it('vérifie l’e-mail seulement s’il est donné', () => {
    expect(buildFeedbackRow({ ...base, contactEmail: 'pas-un-mail' }, ctx)).toEqual({
      ok: false,
      error: 'invalid-email',
    })
    const result = buildFeedbackRow({ ...base, contactEmail: ' moi@exemple.fr ' }, ctx)
    expect(result.ok && result.row.contact_email).toBe('moi@exemple.fr')
  })

  it('ignore une note hors 1–5 et accepte un envoi sans compte', () => {
    const result = buildFeedbackRow({ ...base, rating: 9 }, { ...ctx, userId: null })
    expect(result.ok && result.row.rating).toBeNull()
    expect(result.ok && result.row.user_id).toBeNull()
  })
})

describe('sanitizeFeedbackPath', () => {
  it('ne garde que le chemin interne', () => {
    expect(sanitizeFeedbackPath('/recipes?tri=proteines')).toBe('/recipes')
    expect(sanitizeFeedbackPath('https://ailleurs.fr/x')).toBeNull()
    expect(sanitizeFeedbackPath(undefined)).toBeNull()
  })
})
