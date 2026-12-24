import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Notifications sur cet appareil. Fichier identique dans les 3 carnets.
 *
 * Le navigateur donne une adresse d'envoi, rangée dans `push_devices` (migration
 * 0033 du dépôt vitrine-carnet) ; la base décide chaque jour s'il y a quelque
 * chose à dire et la fonction « send-push » l'envoie.
 *
 * Le choix de la personne (`Choice`) reste sur l'appareil, même déconnectée : au
 * retour du même compte, l'inscription est refaite sans rien redemander.
 */
export type Carnet = 'recettes' | 'budget' | 'sport'
export type PushDb = Pick<SupabaseClient, 'from' | 'rpc' | 'functions'>
export type PushSupport = 'ready' | 'install-first' | 'blocked' | 'none'
type Choice = { userId: string; hour: number }

const CHOICE_KEY = 'lescarnets-push'

export function readPushChoice(userId: string): Choice | null {
  try {
    const choice = JSON.parse(window.localStorage.getItem(CHOICE_KEY) ?? 'null') as Choice | null
    return choice?.userId === userId && Number.isInteger(choice.hour) ? choice : null
  } catch {
    return null
  }
}

function writeChoice(choice: Choice | null) {
  try {
    if (choice) window.localStorage.setItem(CHOICE_KEY, JSON.stringify(choice))
    else window.localStorage.removeItem(CHOICE_KEY)
  } catch {
    // Stockage indisponible : les rappels partent, l'interrupteur l'oubliera.
  }
}

/** Ce que permet cet appareil (pur, testé). */
export function decideSupport(device: {
  hasPush: boolean
  isIos: boolean
  isInstalled: boolean
  permission: string
}): PushSupport {
  // Sur iPhone, les notifications n'existent que pour une appli de l'écran d'accueil.
  if (device.isIos && !device.isInstalled) return 'install-first'
  if (!device.hasPush) return 'none'
  return device.permission === 'denied' ? 'blocked' : 'ready'
}

export function getPushSupport(): PushSupport {
  const { userAgent, maxTouchPoints } = window.navigator
  return decideSupport({
    hasPush: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    // Un iPad récent se présente comme un Mac.
    isIos:
      /iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1),
    isInstalled:
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true,
    permission: 'Notification' in window ? Notification.permission : 'default',
  })
}

/** `false` tant que la migration 0033 n'est pas passée : rien n'est proposé. */
export async function isPushAvailable(db: PushDb): Promise<boolean> {
  const { error } = await db.from('push_devices').select('endpoint').limit(1)
  return !error
}

export function decodeKey(key: string): Uint8Array<ArrayBuffer> {
  const binary = atob(key.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

async function currentSubscription() {
  if (!('serviceWorker' in navigator)) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager?.getSubscription()) ?? null
}

async function subscribe(db: PushDb, carnet: Carnet, hour: number): Promise<string> {
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) throw new Error('Service worker absent.')

  const { data, error } = await db.functions.invoke('send-push', { body: { action: 'key' } })
  if (error) throw error
  const key = decodeKey(String((data as { publicKey?: string }).publicKey ?? ''))

  let subscription = await registration.pushManager.getSubscription()
  const usedKey = subscription?.options.applicationServerKey
  // Inscrit avec une autre clé : le navigateur refuserait d'en changer.
  if (usedKey && new Uint8Array(usedKey).join() !== key.join()) {
    await subscription?.unsubscribe()
    subscription = null
  }
  subscription ??= await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  })

  const { keys } = subscription.toJSON()
  const { error: saveError } = await db.rpc('save_push_device', {
    device_endpoint: subscription.endpoint,
    device_p256dh: keys?.p256dh,
    device_auth: keys?.auth,
    device_carnet: carnet,
    device_hour: hour,
    device_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  if (saveError) throw saveError
  return subscription.endpoint
}

/**
 * À appeler directement au toucher : le navigateur n'accepte la question qu'à ce
 * moment. Rend `false` si la personne refuse.
 */
export async function enablePush(
  db: PushDb,
  carnet: Carnet,
  userId: string,
  hour: number,
): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') return false
  const endpoint = await subscribe(db, carnet, hour)
  writeChoice({ userId, hour })
  // Un essai part tout de suite. S'il échoue, l'inscription reste valable.
  void db.functions
    .invoke('send-push', { body: { action: 'welcome', endpoint } })
    .catch(() => undefined)
  return true
}

export async function changePushHour(db: PushDb, carnet: Carnet, userId: string, hour: number) {
  await subscribe(db, carnet, hour)
  writeChoice({ userId, hour })
}

/** Plus rien n'arrive sur cet appareil. Le choix reste noté pour la prochaine connexion. */
export async function pausePush(db: PushDb): Promise<void> {
  try {
    const subscription = await currentSubscription()
    if (!subscription) return
    // Si la base ne répond pas, l'adresse devient invalide et elle l'effacera au prochain envoi.
    await db.from('push_devices').delete().eq('endpoint', subscription.endpoint)
    await subscription.unsubscribe()
  } catch (error) {
    console.error('Notifications : désinscription incomplète', error)
  }
}

export async function disablePush(db: PushDb): Promise<void> {
  writeChoice(null)
  await pausePush(db)
}

/**
 * À l'ouverture : personne de connecté ou un autre compte, l'appareil ne reçoit
 * plus rien ; le même compte dont l'inscription s'est perdue, elle est refaite.
 */
export async function keepPush(db: PushDb, carnet: Carnet, userId: string | null): Promise<void> {
  try {
    if (getPushSupport() !== 'ready' || Notification.permission !== 'granted') return
    const choice = userId ? readPushChoice(userId) : null
    if (!choice) return await pausePush(db)

    const subscription = await currentSubscription()
    if (subscription) {
      const { data, error } = await db
        .from('push_devices')
        .select('endpoint')
        .eq('endpoint', subscription.endpoint)
      if (error || data.length > 0) return
    }
    await subscribe(db, carnet, choice.hour)
  } catch (error) {
    // Sans réseau par exemple : on réessaiera à la prochaine ouverture.
    console.error('Notifications : vérification impossible', error)
  }
}
