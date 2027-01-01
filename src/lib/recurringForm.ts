import type { RecurringFrequency, RecurringPayment } from '../types/budget'
import { dayBefore, MAX_MONTHS_AHEAD, toDateKey } from './recurringDue'

/**
 * Jour d'une charge tel qu'il sera enregistré. Pur et testé.
 *
 * Rend le message à afficher si la date ne convient pas, sinon les champs de la
 * charge. `shownDate` : l'échéance affichée à l'ouverture du formulaire. Si elle
 * n'a pas changé, la date de départ non plus : une charge du 29 février montrée
 * au 28 février 2029 reste une charge du 29.
 */
export function readTiming({
  frequency,
  dayOfMonth,
  nextDueDate,
  previous,
  shownDate = '',
  today,
}: {
  frequency: RecurringFrequency
  dayOfMonth: number
  nextDueDate: string
  previous?: RecurringPayment | null
  shownDate?: string
  today: string
}): string | Pick<RecurringPayment, 'dayOfMonth' | 'frequency' | 'firstDueDate'> {
  if (frequency === 'monthly') {
    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
      return 'Le jour du mois doit être compris entre 1 et 31.'
    }
    // Déjà mensuelle sans la colonne en base : ne rien envoyer de nouveau.
    return { dayOfMonth, frequency: previous?.frequency && 'monthly', firstDueDate: undefined }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDueDate)) return 'Choisissez la date de la prochaine échéance.'

  if (previous && nextDueDate === shownDate) {
    return {
      frequency,
      dayOfMonth: previous.dayOfMonth,
      firstDueDate: frequency === previous.frequency ? previous.firstDueDate : nextDueDate,
    }
  }

  if (nextDueDate < today) return 'La prochaine échéance ne peut pas être passée.'
  if (nextDueDate > lastDueDate(today)) return 'Choisissez une date dans les deux ans.'
  const settled = previous?.settledUntil
  if (settled !== undefined && nextDueDate <= settled) {
    return `Cette charge est déjà réglée jusqu’au ${longDate(settled)}. Choisissez une date plus tard.`
  }
  return { frequency, dayOfMonth: Number(nextDueDate.slice(8)), firstDueDate: nextDueDate }
}

/** Dernière date proposée : deux ans après aujourd'hui. */
export function lastDueDate(today: string): string {
  const [year, month, day] = today.split('-').map(Number)
  return dayBefore(toDateKey(new Date(year, month - 1 + MAX_MONTHS_AHEAD, day + 1)))
}

const longDate = (dateKey: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(`${dateKey}T12:00:00`))
    .replace(/^1 /, '1er ')
