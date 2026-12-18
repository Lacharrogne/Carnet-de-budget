/**
 * Après une mise en ligne, un onglet resté ouvert réclame d'anciens morceaux
 * de code (pages chargées à la demande) qui n'existent plus : la page plantait
 * avec « Failed to fetch dynamically imported module ». Vite signale ce cas
 * par l'événement `vite:preloadError` : on recharge alors la page une fois
 * pour récupérer la nouvelle version (garde-fou de 10 s contre les boucles).
 */
const RELOAD_KEY = 'chunk-reload-at'

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    let last = 0
    try {
      last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0)
    } catch {
      // Stockage indisponible : on recharge quand même une fois.
    }
    if (Date.now() - last < 10_000) return

    try {
      window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
    } catch {
      // ignoré
    }
    event.preventDefault()
    window.location.reload()
  })
}

export {}
