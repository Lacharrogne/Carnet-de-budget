import type { Session, SupabaseClient, User } from '@supabase/supabase-js'

import { isNetworkDown, reportNetwork } from './networkState'

/**
 * Accès au compte quand le réseau manque. Identique dans le budget.
 *
 * - La personne connectée se lit dans la session gardée sur l'appareil : une
 *   session expirée qu'on ne peut pas renouveler n'est pas une déconnexion.
 * - Une requête sans jeton valide est bloquée : partie en anonyme, elle
 *   recevrait « aucune donnée », qu'on prendrait pour la vérité.
 * - Les lectures des tables `copies` sont gardées et resservies sans réseau.
 *   N'y mettre **aucune** table dont la lecture sert à calculer une écriture
 *   (soldes, synchronisations) : on écrirait à partir d'une valeur périmée.
 */
type OfflineAccessOptions = {
  url: string
  key: string
  storage: () => Pick<Storage, 'getItem'>
  copies?: string[]
}

/** Sans réponse au-delà, une copie est montrée ; sans copie, on attend encore. */
const READ_PATIENCE_MS = 5_000
const KNOWN_DOWN_PATIENCE_MS = 1_000
const REQUEST_TIMEOUT_MS = 20_000
/** L'abonnement bloque l'ouverture des pages : on n'attend pas, l'accès reste ouvert. */
const SUBSCRIPTION_TIMEOUT_MS = 6_000

const copyName = (userId: string | null) => `carnet-copie:${userId ?? 'public'}`

export function tableOf(url: string): string | null {
  return /\/rest\/v1\/([a-z_]+)/.exec(url)?.[1] ?? null
}

export async function forgetCopies(userId: string): Promise<void> {
  try {
    await caches.delete(copyName(userId))
  } catch {
    // Pas de cache sur ce navigateur : rien à effacer.
  }
}

/**
 * La bibliothèque réessaie trois fois une lecture coupée (7 s d'attente), sauf
 * si l'erreur s'appelle `AbortError`. Sans réseau, on veut la réponse tout de suite.
 */
function unreachable(detail: string, cause?: unknown): Error {
  const error = new TypeError(`Failed to fetch (${detail})`, { cause })
  error.name = 'AbortError'
  return error
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function createOfflineAccess({ url, key, storage, copies = [] }: OfflineAccessOptions) {
  const sessionKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`

  const readStoredSession = (): Session | null => {
    try {
      const session = JSON.parse(storage().getItem(sessionKey) ?? 'null') as Session | null
      return session?.user?.id ? session : null
    } catch {
      return null
    }
  }
  const readStoredUser = (): User | null => readStoredSession()?.user ?? null

  const reach: typeof fetch = async (input, init) => {
    const target = input instanceof Request ? input.url : String(input)
    const controller = new AbortController()
    const abort = () => controller.abort()
    init?.signal?.addEventListener('abort', abort)
    const isSubscription = tableOf(target) === 'subscriptions'
    const limit = isSubscription ? SUBSCRIPTION_TIMEOUT_MS : REQUEST_TIMEOUT_MS
    const timer = setTimeout(abort, limit)
    try {
      const response = await fetch(input, { ...init, signal: controller.signal })
      reportNetwork(true)
      return response
    } catch (error) {
      if (init?.signal?.aborted) throw error
      reportNetwork(false)
      const isWorthRetrying = navigator.onLine && !controller.signal.aborted && !isSubscription
      if (isWorthRetrying) throw error
      throw unreachable('compte injoignable', error)
    } finally {
      clearTimeout(timer)
      init?.signal?.removeEventListener('abort', abort)
    }
  }

  const readCopy = async (copyKey: string): Promise<Response | undefined> => {
    try {
      return await (await caches.open(copyName(readStoredUser()?.id ?? null))).match(copyKey)
    } catch {
      return undefined
    }
  }

  const keepCopy = async (copyKey: string, userId: string | null, response: Response) => {
    try {
      const body = await response.text()
      const headers = { 'content-type': response.headers.get('content-type') ?? 'application/json' }
      await (await caches.open(copyName(userId))).put(copyKey, new Response(body, { headers }))
    } catch {
      // Plus de place ou pas de cache : la page reste lisible avec du réseau.
    }
  }

  const guardedFetch: typeof fetch = async (input, init) => {
    const target = input instanceof Request ? input.url : String(input)
    const table = tableOf(target)
    if (!table) return fetch(input, init)

    const headers = new Headers(init?.headers)
    const user = readStoredUser()
    const isStale = user !== null && headers.get('Authorization') === `Bearer ${key}`
    const attempt = async () => {
      if (!isStale) return reach(input, init)
      reportNetwork(false)
      throw unreachable('session à renouveler')
    }

    const isRead = (init?.method ?? 'GET') === 'GET'
    if (!isRead || !copies.includes(table)) return attempt()

    // Une ligne seule et une liste ont la même adresse : le format les distingue.
    const copyKey = `${target}${target.includes('?') ? '&' : '?'}_format=${encodeURIComponent(headers.get('Accept') ?? '')}`
    const live = attempt().then((response) => {
      if (response.ok) void keepCopy(copyKey, user?.id ?? null, response.clone())
      return response
    })
    const first = await Promise.race([
      live.catch(() => null),
      // Réseau déjà en panne : la page suivante n'attend pas autant.
      wait(isNetworkDown() ? KNOWN_DOWN_PATIENCE_MS : READ_PATIENCE_MS).then(() => null),
    ])
    if (first) return first
    const copy = await readCopy(copyKey)
    if (!copy) return live
    reportNetwork(false)
    return copy
  }

  /**
   * Renouveler une session expirée sans réseau peut prendre 30 s, et chaque
   * requête l'attend. On rend la main plus tôt : `guardedFetch` fait le reste.
   */
  const attach = <Client extends SupabaseClient>(client: Client): Client => {
    const getSession = client.auth.getSession.bind(client.auth)
    client.auth.getSession = () => {
      const stored = readStoredSession()
      const isExpired = stored?.expires_at !== undefined && stored.expires_at * 1000 < Date.now() + 90_000
      if (!isExpired) return getSession()
      const patience = navigator.onLine ? READ_PATIENCE_MS : 0
      return Promise.race([
        getSession(),
        wait(patience).then(() => ({ data: { session: null }, error: null }) as const),
      ])
    }
    return client
  }

  return { fetch: guardedFetch, readStoredUser, readStoredSession, attach }
}
