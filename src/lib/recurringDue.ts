import type { RecurringPayment, Transaction } from '../types/budget'
import { cents } from './amounts'

/**
 * Charges et revenus fixes dont le jour est passé et qu'il reste à noter.
 *
 * Deux choses disent qu'une échéance est traitée, une seule suffit :
 * - `settledUntil` : tout est réglé jusqu'à cette date (noté, ou « pas ce mois-ci ») ;
 * - un mouvement portant l'identifiant de l'échéance (`movementIdFor`). Il est le
 *   même sur tous les appareils : la confirmer deux fois ne crée qu'un mouvement.
 */
export type DuePayment = {
  payment: RecurringPayment
  /** Jour de l'échéance, AAAA-MM-JJ. */
  dueDate: string
  /** Échéances suivantes de la même charge, elles aussi à noter. */
  laterCount: number
  /** Mouvement déjà noté qui y ressemble, sans certitude. */
  lookalike?: Transaction
}

/** Au-delà, on ne remonte plus : personne ne rattrape une année de loyers. */
const MAX_MONTHS_BACK = 12
/** Écart accepté entre le jour prévu et un mouvement noté à la main. */
const MATCH_DAYS = 10

const pad = (value: number) => String(value).padStart(2, '0')

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function dayBefore(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  return toDateKey(new Date(year, month - 1, day - 1))
}

/** Dernier jour du mois de cette date (ou de ce mois). */
export function monthEnd(key: string): string {
  const [year, month] = key.split('-').map(Number)
  return toDateKey(new Date(year, month, 0))
}

/** Jour de l'échéance dans un mois : un « 31 » tombe le dernier jour des mois courts. */
export function dueDateIn(payment: Pick<RecurringPayment, 'dayOfMonth'>, monthKey: string): string {
  const lastDay = Number(monthEnd(monthKey).slice(8))
  return `${monthKey.slice(0, 7)}-${pad(Math.min(Math.max(payment.dayOfMonth, 1), lastDay))}`
}

/** Une charge créée le 31 n'existait pas le 1er : cette échéance n'est ni montrée, ni demandée. */
function isBeforeCreation(payment: RecurringPayment, dueDate: string): boolean {
  return payment.createdAt !== undefined && dueDate < toDateKey(new Date(payment.createdAt))
}

/** Identifiant du mouvement d'une échéance : toujours le même pour une charge et un mois. */
export function movementIdFor(paymentId: string, dueDate: string): string {
  const month = Number(dueDate.slice(0, 7).replace('-', ''))
  const head = /^[0-9a-f]{8}(?=-)/i.exec(paymentId)?.[0]
  if (!head) return `${paymentId}-${month}`
  const mixed = ((parseInt(head, 16) ^ month) >>> 0).toString(16).padStart(8, '0')
  return mixed + paymentId.slice(8).toLowerCase()
}

const dayNumber = (dateKey: string) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / 86_400_000
}
const simplify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

function closeMovements(payment: RecurringPayment, dueDate: string, transactions: Transaction[]) {
  const due = dayNumber(dueDate)
  return transactions.filter(
    (transaction) =>
      transaction.type === payment.type &&
      Math.abs(dayNumber(transaction.date.slice(0, 10)) - due) <= MATCH_DAYS,
  )
}

/** Vrai si l'échéance a déjà son mouvement : le sien, ou le même nom et le même montant. */
function isNoted(payment: RecurringPayment, dueDate: string, transactions: Transaction[]): boolean {
  const id = movementIdFor(payment.id, dueDate)
  if (transactions.some((transaction) => transaction.id === id)) return true
  const title = simplify(payment.title)
  return closeMovements(payment, dueDate, transactions).some(
    (transaction) =>
      simplify(transaction.title) === title &&
      cents(transaction.amount) === cents(payment.amount),
  )
}

/** Vrai si l'échéance de ce mois est traitée : ne plus la compter ni la montrer comme prévue. */
export function isHandledIn(
  payment: RecurringPayment,
  monthKey: string,
  transactions: Transaction[],
): boolean {
  const dueDate = dueDateIn(payment, monthKey)
  if (isBeforeCreation(payment, dueDate)) return true
  if (payment.settledUntil === undefined) return false
  return payment.settledUntil >= dueDate || isNoted(payment, dueDate, transactions)
}

/** Ce qui doit encore passer ce mois-ci : à venir, ou en retard de confirmation. */
export function getExpectedThisMonth(
  payments: RecurringPayment[],
  transactions: Transaction[],
  today: string,
): RecurringPayment[] {
  return payments.filter((payment) => {
    if (!payment.isActive) return false
    const dueDate = dueDateIn(payment, today)
    if (payment.settledUntil === undefined) return dueDate > today
    return !isHandledIn(payment, today, transactions)
  })
}

/** Une ligne par charge : sa plus ancienne échéance à noter, les plus anciennes d'abord. */
export function getDuePayments(
  payments: RecurringPayment[],
  transactions: Transaction[],
  today: string,
): DuePayment[] {
  const [year, month] = today.split('-').map(Number)
  const months = Array.from({ length: MAX_MONTHS_BACK + 1 }, (_, index) =>
    toDateKey(new Date(year, month - 1 - MAX_MONTHS_BACK + index, 1)),
  )

  const due = payments.flatMap((payment): DuePayment[] => {
    const { settledUntil } = payment
    // Colonne absente : le script 0030 n'est pas encore passé, on ne demande rien.
    if (!payment.isActive || settledUntil === undefined) return []

    const dates = months
      .map((monthKey) => dueDateIn(payment, monthKey))
      .filter((date) => date > settledUntil && date <= today && !isBeforeCreation(payment, date) && !isNoted(payment, date, transactions))
    if (dates.length === 0) return []
    return [{ payment, dueDate: dates[0], laterCount: dates.length - 1 }]
  })

  // Le mouvement d'une autre charge fixe ne peut pas être celui-ci.
  const ownIds = new Set(
    payments.flatMap((payment) => months.map((monthKey) => movementIdFor(payment.id, monthKey))),
  )
  const others = transactions.filter((transaction) => !ownIds.has(transaction.id))

  return due
    .map((item) => {
      const title = simplify(item.payment.title)
      const lookalike = closeMovements(item.payment, item.dueDate, others).find((transaction) => {
        const other = simplify(transaction.title)
        const isSameName =
          other === title ||
          (Math.min(other.length, title.length) >= 4 &&
            (` ${other} `.includes(` ${title} `) || ` ${title} `.includes(` ${other} `)))
        const isSameSpending =
          transaction.category === item.payment.category &&
          cents(transaction.amount) === cents(item.payment.amount)
        return isSameName || isSameSpending
      })
      return lookalike ? { ...item, lookalike } : item
    })
    .sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) || a.payment.title.localeCompare(b.payment.title, 'fr'),
    )
}

/** Mouvement à enregistrer pour une échéance, avec le vrai montant et le vrai jour. */
export function buildDueMovement(
  payment: RecurringPayment,
  dueDate: string,
  { amount = payment.amount, date = dueDate }: { amount?: number; date?: string } = {},
): Transaction {
  return {
    id: movementIdFor(payment.id, dueDate),
    title: payment.title,
    amount: cents(amount),
    type: payment.type,
    category: payment.category,
    accountId: payment.accountId,
    date,
    isRecurring: true,
  }
}
