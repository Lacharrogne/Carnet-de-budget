import type { Transaction } from '../types/budget'

/**
 * Un mouvement et tout ce qu'il change (soldes, dette, épargne), enregistrés
 * ensemble par la fonction SQL `save_movement` : tout passe, ou rien.
 *
 * La renvoyer est sans risque, la base reconnaît l'identifiant. Une réponse
 * perdue se règle donc en renvoyant la même demande.
 */
export type MovementAction = 'create' | 'update' | 'delete'

export type SavedMovement = {
  /** `already` : ce mouvement existait, rien n'a changé. `missing` : il n'existe plus. */
  status: 'saved' | 'already' | 'missing'
  transaction: Transaction | null
  /** Montants relus en base, par identifiant. */
  accounts: Record<string, number>
  debts: Record<string, number>
  goals: Record<string, number>
  funds: Record<string, number>
}

type Send = (
  ownerId: string,
  id: string,
  action: MovementAction,
  transaction: Transaction | null,
) => Promise<SavedMovement>

const codeOf = (error: unknown) => String((error as { code?: unknown } | null)?.code ?? '')
/** La fonction n'existe pas encore : migration 0031 à exécuter. */
const isMissingFunction = (error: unknown) => /^(PGRST202|42883)$/.test(codeOf(error))

export function createMovementSaver({
  send,
  newId,
  pause = (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
}: {
  send: Send
  newId: () => string
  pause?: (ms: number) => Promise<void>
}) {
  let isAvailable = true
  /** Envois sans réponse : la même saisie, renvoyée, garde son identifiant. */
  const unanswered = new Map<string, string>()

  /** Rend `null` si la base n'a pas la fonction : rien n'a été écrit. */
  async function save(
    ownerId: string,
    id: string,
    action: MovementAction,
    transaction: Transaction | null,
    tries = 1,
  ): Promise<SavedMovement | null> {
    if (!isAvailable) return null
    for (let left = tries; ; ) {
      try {
        return await send(ownerId, id, action, transaction)
      } catch (error) {
        if (isMissingFunction(error)) {
          isAvailable = false
          return null
        }
        left -= 1
        // Un code vient de la base : réessayer ne changera pas sa réponse.
        if (left <= 0 || codeOf(error)) throw error
        await pause(700)
      }
    }
  }

  return {
    save,

    /** Nouveau mouvement saisi dans un formulaire, qui reste ouvert en cas d'échec. */
    async create(ownerId: string, transaction: Transaction): Promise<SavedMovement | null> {
      const key = JSON.stringify([ownerId, { ...transaction, id: '' }])
      const id = unanswered.get(key) ?? newId()
      unanswered.set(key, id)
      const result = await save(ownerId, id, 'create', { ...transaction, id }, 3)
      unanswered.delete(key)
      return result
    },
  }
}

/** Remplace dans une liste les montants renvoyés par la base. */
export function withAmounts<T extends { id: string }, K extends keyof T>(
  items: T[],
  field: K,
  amounts: Record<string, number>,
): T[] {
  if (Object.keys(amounts).length === 0) return items
  return items.map((item) => (item.id in amounts ? { ...item, [field]: amounts[item.id] } : item))
}
