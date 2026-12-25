/**
 * Après une mise en ligne, un onglet resté ouvert réclame d'anciens fichiers de
 * page (chargés à la demande) qui n'existent plus. Quand une page à afficher
 * manque ainsi, on recharge une fois pour récupérer la nouvelle version.
 *
 * Appelé par `ErrorBoundary`, donc seulement pour une page qu'on veut voir : un
 * chargement en arrière-plan qui échoue ne recharge rien. Identique dans les 3 carnets.
 */
const RELOAD_KEY = 'chunk-reload-at'
const MISSING_FILE =
  /dynamically imported module|importing a module script|unable to preload css/i

let isLeaving = false

/** Rechargement en cours : rien à afficher ni à signaler. */
export const isReloading = () => isLeaving

/** Vrai si la page se recharge. Une seule fois par 10 s, pour ne pas boucler. */
export function reloadIfOutdated(error: unknown): boolean {
  if (isLeaving) return true
  // Sans réseau, recharger ne ramènerait pas la page.
  if (!navigator.onLine || !MISSING_FILE.test(String((error as Error | null)?.message))) return false
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < 10_000) return false
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    // Sans stockage, rien n'arrêterait une boucle : l'écran d'erreur propose de recharger.
    return false
  }
  isLeaving = true
  window.location.reload()
  return true
}
