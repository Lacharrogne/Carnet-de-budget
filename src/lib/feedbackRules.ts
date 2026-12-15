/**
 * Page « Avis » : règles pures (testables) de validation d'un avis avant envoi
 * dans la table partagée `feedback` (migration 0021 du dépôt vitrine-carnet).
 *
 * Fichier identique dans les trois carnets : le modifier partout à la fois.
 */
export type FeedbackApp = 'recettes' | 'budget' | 'sport'
export type FeedbackKind = 'bug' | 'idea' | 'praise' | 'other'

export const FEEDBACK_KINDS: readonly FeedbackKind[] = ['bug', 'idea', 'praise', 'other']
export const FEEDBACK_MESSAGE_MAX = 4000

export type FeedbackInput = {
  kind: FeedbackKind
  rating: number | null
  message: string
  /** Vide si la personne ne souhaite pas de réponse. */
  contactEmail: string
}

export type FeedbackRow = {
  app: FeedbackApp
  user_id: string | null
  kind: FeedbackKind
  rating: number | null
  message: string
  path: string | null
  contact_email: string | null
}

export type FeedbackValidation =
  | { ok: true; row: FeedbackRow }
  | { ok: false; error: 'empty-message' | 'message-too-long' | 'invalid-email' }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Chemin seul, jamais les paramètres d'URL (ils peuvent contenir des données). */
export function sanitizeFeedbackPath(path: string | null | undefined): string | null {
  if (!path || !path.startsWith('/')) return null
  return path.split(/[?#]/)[0].slice(0, 200)
}

export function buildFeedbackRow(
  input: FeedbackInput,
  context: { app: FeedbackApp; userId: string | null; path: string | null },
): FeedbackValidation {
  const message = input.message.trim()
  if (!message) return { ok: false, error: 'empty-message' }
  if (message.length > FEEDBACK_MESSAGE_MAX) return { ok: false, error: 'message-too-long' }

  const email = input.contactEmail.trim()
  if (email && (email.length > 320 || !EMAIL_PATTERN.test(email))) {
    return { ok: false, error: 'invalid-email' }
  }

  const rating =
    input.rating !== null && Number.isInteger(input.rating) && input.rating >= 1 && input.rating <= 5
      ? input.rating
      : null

  return {
    ok: true,
    row: {
      app: context.app,
      user_id: context.userId,
      kind: FEEDBACK_KINDS.includes(input.kind) ? input.kind : 'other',
      rating,
      message,
      path: sanitizeFeedbackPath(context.path),
      contact_email: email || null,
    },
  }
}
