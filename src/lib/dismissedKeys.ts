/** Propositions écartées par la personne (abonnements repérés), gardées sur l'appareil. */
const KEY = 'budget-dismissed-subscriptions'

export function readDismissedKeys(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function saveDismissedKeys(keys: string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set(keys)].slice(-200)))
  } catch {
    // Stockage plein ou refusé : la proposition reviendra, rien n'est perdu.
  }
}
