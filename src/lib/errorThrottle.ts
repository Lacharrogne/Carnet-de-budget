/**
 * Décide si une erreur mérite d'être remontée : anti-doublon et plafond par
 * session. Logique **pure** (l'horloge est passée en paramètre) pour rester
 * testable — c'est elle qui empêche un composant en boucle de remplir la base.
 */

export type ThrottleState = {
  sent: number
  lastSentAt: Map<string, number>
}

export const MAX_PER_SESSION = 10
export const DEDUPE_WINDOW_MS = 60_000

export function createThrottleState(): ThrottleState {
  return { sent: 0, lastSentAt: new Map() }
}

/**
 * `true` si l'erreur doit partir. Met l'état à jour au passage.
 *
 * - un même message n'est pas renvoyé avant `DEDUPE_WINDOW_MS` ;
 * - au-delà de `MAX_PER_SESSION` envois, on se tait : le problème est signalé.
 */
export function shouldReport(
  state: ThrottleState,
  message: string,
  now: number,
): boolean {
  if (state.sent >= MAX_PER_SESSION) return false

  const previous = state.lastSentAt.get(message)
  if (previous !== undefined && now - previous < DEDUPE_WINDOW_MS) return false

  state.lastSentAt.set(message, now)
  state.sent += 1
  return true
}

/** Situations normales, déjà expliquées à la personne : rien à corriger. */
const EXPECTED =
  /invalid login credentials|email not confirmed|invalid refresh token|refresh token not found|user already registered|compte injoignable/i
/** Coupure de réseau, si l'appareil se dit hors ligne. En ligne, c'est peut-être une panne. */
const UNREACHED =
  /failed to fetch|load failed|networkerror|dynamically imported module|importing a module script/i

export function isExpected(message: string, isOnline: boolean): boolean {
  return EXPECTED.test(message) || (!isOnline && UNREACHED.test(message))
}

/**
 * Transforme les arguments d'un `console.error(...)` en erreur à remonter.
 *
 * - le premier objet `Error` trouvé est l'erreur ; le premier texte sert de
 *   contexte (« Erreur lors de la sauvegarde : ») ;
 * - une erreur Supabase (objet `{ message, code }`) est traitée de même ;
 * - sinon, les textes mis bout à bout forment le message ;
 * - rien d'exploitable (ni texte ni Error) : `null`, on ne remonte rien.
 */
export function fromConsoleArgs(
  args: unknown[],
): { error: unknown; context?: string } | null {
  const error = args.find((arg) => arg instanceof Error)
  const texts = args
    .filter((arg): arg is string => typeof arg === 'string')
    .map((text) => text.trim())
    .filter(Boolean)

  if (error) {
    const context = texts[0]?.replace(/\s*:\s*$/, '')
    return context ? { error, context } : { error }
  }

  // Erreur Supabase : un simple objet { message, code }, pas une Error.
  const detail = args.find(
    (arg): arg is { message: string; code?: unknown } =>
      typeof arg === 'object' &&
      arg !== null &&
      typeof (arg as { message?: unknown }).message === 'string',
  )
  if (detail) {
    const code = typeof detail.code === 'string' && detail.code ? ` (${detail.code})` : ''
    const context = texts[0]?.replace(/\s*:\s*$/, '')
    const error = `${detail.message}${code}`
    return context ? { error, context } : { error }
  }

  const message = texts.join(' ')
  return message ? { error: message } : null
}
