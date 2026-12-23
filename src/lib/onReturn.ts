/** Absence à partir de laquelle on relit le compte (un autre appareil a pu l'enrichir). */
const MIN_ABSENCE_MS = 30_000

/** Une saisie est en cours : relire les données pourrait vider un formulaire. */
function isEditing(): boolean {
  return Boolean(
    document.querySelector('[role="dialog"], [aria-modal="true"]') ||
      document.activeElement?.matches('input, textarea, select'),
  )
}

/**
 * Appelle `refresh` quand la personne revient sur l'appli après une absence.
 *
 * `isIdle()` est à vérifier après la lecture et avant d'afficher : si la
 * personne a touché l'écran entre-temps, on abandonne plutôt que de remplacer
 * ce qu'elle vient de faire.
 */
export function onReturn(refresh: (isIdle: () => boolean) => void): () => void {
  let hiddenAt = 0
  let gestures = 0

  const countGesture = () => {
    gestures += 1
  }

  const handleVisibility = () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now()
      return
    }

    const wasAway = hiddenAt > 0 && Date.now() - hiddenAt >= MIN_ABSENCE_MS
    hiddenAt = 0
    if (!wasAway || isEditing()) return

    const before = gestures
    refresh(() => gestures === before && !isEditing())
  }

  document.addEventListener('visibilitychange', handleVisibility)
  window.addEventListener('pointerdown', countGesture, true)
  window.addEventListener('keydown', countGesture, true)

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility)
    window.removeEventListener('pointerdown', countGesture, true)
    window.removeEventListener('keydown', countGesture, true)
  }
}
