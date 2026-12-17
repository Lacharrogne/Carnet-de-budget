import { useSyncExternalStore } from 'react'

/**
 * Rappels du jour : une fois par jour, à l'ouverture du carnet, Chloé
 * rappelle ce qui arrive (charge prélevée bientôt, séance prévue, menu du
 * jour). Rien ne part hors de l'appareil : c'est un rappel dans l'app, pas
 * une notification envoyée par un serveur.
 *
 * Réglage local « Rappels du jour » (activé par défaut) et date du dernier
 * affichage, en `localStorage` (propre à chaque carnet).
 */

export type Reminder = {
  /** Identifiant stable (sert de clé React). */
  id: string
  emoji: string
  text: string
  /** Lien interne à ouvrir au clic (facultatif). */
  to?: string
  /** Lien externe (le Hub d'abonnement, par exemple), à la place de `to`. */
  href?: string
}

export type RemindersSetting = 'on' | 'off'

export const REMINDERS_SETTING_KEY = 'lescarnets-reminders'
export const REMINDERS_SHOWN_KEY = 'lescarnets-reminders-shown'
const CHANGE_EVENT = 'lescarnets-reminders-change'

/** Nombre maximal de rappels montrés d'un coup : au-delà, ça devient une liste. */
export const MAX_REMINDERS = 3

export function readRemindersSetting(): RemindersSetting {
  try {
    return window.localStorage.getItem(REMINDERS_SETTING_KEY) === 'off' ? 'off' : 'on'
  } catch {
    return 'on'
  }
}

export function writeRemindersSetting(setting: RemindersSetting) {
  try {
    window.localStorage.setItem(REMINDERS_SETTING_KEY, setting)
  } catch {
    // Stockage indisponible : le choix vaut pour la session.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

export function useRemindersSetting(): [RemindersSetting, (setting: RemindersSetting) => void] {
  const setting = useSyncExternalStore(subscribe, readRemindersSetting, () => 'on' as const)
  return [setting, writeRemindersSetting]
}

/** Date du jour au format AAAA-MM-JJ, en heure locale. */
export function toDayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function readLastShownDay(): string | null {
  try {
    return window.localStorage.getItem(REMINDERS_SHOWN_KEY)
  } catch {
    return null
  }
}

export function markShownToday(today: string) {
  try {
    window.localStorage.setItem(REMINDERS_SHOWN_KEY, today)
  } catch {
    // Sans stockage, le rappel pourra revenir : sans gravité.
  }
}

/** Faut-il montrer les rappels maintenant ? (pur, testé) */
export function shouldShowReminders(
  reminders: Reminder[],
  lastShownDay: string | null,
  today: string,
  setting: RemindersSetting,
): boolean {
  return setting === 'on' && reminders.length > 0 && lastShownDay !== today
}

/** Nombre de jours entre deux dates AAAA-MM-JJ (b − a), insensible à l'heure d'été. */
export function daysBetween(a: string, b: string): number {
  const toUtc = (key: string) => {
    const [year, month, day] = key.split('-').map(Number)
    return Date.UTC(year, month - 1, day)
  }
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000)
}

/** « aujourd'hui », « demain », « dans 3 jours ». */
export function relativeDayLabel(days: number): string {
  if (days <= 0) return 'aujourd’hui'
  if (days === 1) return 'demain'
  return `dans ${days} jours`
}

/** Sous ce nombre de jours, Chloé prévient que l'essai se termine. */
export const TRIAL_ENDING_DAYS = 3

/**
 * Rappel « fin d'essai proche » (pur, testé) : seulement pendant l'essai et
 * dans les derniers jours. `tutoiement` pour le Carnet de sport.
 */
export function buildTrialReminder(
  status: string,
  daysLeft: number,
  hubUrl: string,
  { tutoiement = false }: { tutoiement?: boolean } = {},
): Reminder | null {
  if (status !== 'trialing' || daysLeft < 1 || daysLeft > TRIAL_ENDING_DAYS) return null
  const days = `${daysLeft} jour${daysLeft > 1 ? 's' : ''}`
  return {
    id: 'trial-ending',
    emoji: '⏳',
    text: tutoiement
      ? `Plus que ${days} d’essai : abonne-toi pour garder ton carnet`
      : `Plus que ${days} d’essai : abonnez-vous pour garder votre carnet`,
    href: hubUrl,
  }
}
