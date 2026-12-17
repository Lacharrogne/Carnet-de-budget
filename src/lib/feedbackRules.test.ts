import { describe, expect, it } from 'vitest'
import { buildFeedbackRow, isMissingColumnError, sanitizeFeedbackPath, withoutPublicFields, type FeedbackInput } from './feedbackRules'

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

describe('publication sur la vitrine', () => {
  it('n’ajoute les champs publics qu’avec l’accord de l’auteur', () => {
    const sans = buildFeedbackRow(base, ctx)
    expect(sans.ok && 'public_consent' in sans.row).toBe(false)
    const avec = buildFeedbackRow({ ...base, publicConsent: true, publicName: '  Léa   M. ' }, ctx)
    expect(avec.ok && avec.row.public_consent).toBe(true)
    expect(avec.ok && avec.row.public_name).toBe('Léa M.')
    const anonyme = buildFeedbackRow({ ...base, publicConsent: true, publicName: '   ' }, ctx)
    expect(anonyme.ok && anonyme.row.public_name).toBeNull()
  })

  it('coupe le prénom à 40 caractères', () => {
    const result = buildFeedbackRow({ ...base, publicConsent: true, publicName: 'x'.repeat(60) }, ctx)
    expect(result.ok && result.row.public_name?.length).toBe(40)
  })

  it('sait renvoyer l’avis sans colonnes publiques si la base est ancienne', () => {
    const result = buildFeedbackRow({ ...base, publicConsent: true, publicName: 'Léa' }, ctx)
    if (!result.ok) throw new Error('avis invalide')
    expect(withoutPublicFields(result.row)).not.toHaveProperty('public_consent')
    expect(withoutPublicFields(result.row)).not.toHaveProperty('public_name')
    expect(isMissingColumnError({ code: 'PGRST204' })).toBe(true)
    expect(isMissingColumnError({ code: '42703' })).toBe(true)
    expect(isMissingColumnError({ code: '23514' })).toBe(false)
    expect(isMissingColumnError(null)).toBe(false)
  })
})
