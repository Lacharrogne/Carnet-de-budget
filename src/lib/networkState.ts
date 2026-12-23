/**
 * Le compte répond-il ? Déduit des requêtes elles-mêmes : `navigator.onLine`
 * reste vrai sur un réseau accroché mais muet. Identique dans le budget.
 */
let isDown = typeof navigator !== 'undefined' && navigator.onLine === false
const listeners = new Set<() => void>()

export function reportNetwork(isReachable: boolean): void {
  if (isDown === !isReachable) return
  isDown = !isReachable
  listeners.forEach((listener) => listener())
}

export const isNetworkDown = () => isDown

export function subscribeNetwork(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => reportNetwork(false))
  // À confirmer par la requête suivante, qui remettra le bandeau si besoin.
  window.addEventListener('online', () => reportNetwork(true))
}
