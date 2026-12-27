import type { Transaction } from '../types/budget'
import { cents } from './amounts'
import { asOnStatement } from './csvImport'
import { NO_FILTERS, writeMovementFilters } from './movementFilter'
import { toDateKey, type DuePayment } from './recurringDue'

/** Comparer le solde du carnet à celui de la banque. Tout est pur et testé. */

/** Au-delà, un mouvement noté est sûrement déjà passé à la banque. */
const PENDING_DAYS = 10
/** Un même achat noté deux fois l'est souvent à un ou deux jours d'écart (saisi, puis importé). */
const DOUBLE_DAYS = 3
const SEARCHED_DAYS = 60

export type GapClue =
  /** Une ou plusieurs échéances passées, pas encore notées, font tout l'écart. */
  | { kind: 'due'; titles: string[]; amount: number }
  /** Le même mouvement est là deux fois. */
  | { kind: 'double'; title: string; amount: number; date: string; otherDate: string }
  /** Noté dans le mauvais sens : dépense au lieu de revenu, ou l'inverse. */
  | { kind: 'reversed'; title: string; amount: number; date: string; type: 'income' | 'expense' }
  /** Noté ici, mais la banque ne l'a peut-être pas encore compté. */
  | { kind: 'pending'; title: string; amount: number; date: string }

/** Ce qui manque au carnet pour arriver au solde de la banque : négatif s'il manque une dépense. */
export const gapWithBank = (bankBalance: number, notedBalance: number) =>
  // « + 0 » : jamais « -0 ».
  cents(bankBalance - notedBalance) + 0

const daysBetween = (first: string, second: string) =>
  Math.round((Date.parse(second) - Date.parse(first)) / 86_400_000)

/** Pistes qui expliquent l'écart au centime près, de la plus sûre à la moins sûre. */
export function findGapClues({
  accountId,
  gap,
  transactions,
  due,
  today = toDateKey(new Date()),
}: {
  accountId: string
  gap: number
  transactions: Transaction[]
  due: DuePayment[]
  today?: string
}): GapClue[] {
  if (gap === 0) return []
  const clues: GapClue[] = []

  const owed = due
    .filter((item) => item.payment.accountId === accountId && !item.lookalike)
    .map(({ payment }) => ({
      title: payment.title,
      change: payment.type === 'income' ? payment.amount : -payment.amount,
    }))
  const single = owed.find((item) => cents(item.change) === gap)
  const all = cents(owed.reduce((total, item) => total + item.change, 0))
  if (single) clues.push({ kind: 'due', titles: [single.title], amount: Math.abs(gap) })
  else if (owed.length > 1 && all === gap) {
    clues.push({ kind: 'due', titles: owed.map((item) => item.title), amount: Math.abs(gap) })
  }

  // Du plus récent au plus ancien, un ticket réparti comptant pour une ligne.
  const recent = asOnStatement(transactions)
    .flatMap((item) => {
      const isEntry = item.toAccountId === accountId
      if (item.accountId !== accountId && !isEntry) return []
      if (daysBetween(item.date, today) > SEARCHED_DAYS) return []
      const change = cents(isEntry || item.type === 'income' ? item.amount : -item.amount)
      return [{ title: item.title ?? '', date: item.date, amount: item.amount, type: item.type, change }]
    })
    .sort((first, second) => second.date.localeCompare(first.date))

  // Retirer ce mouvement ramènerait au solde de la banque.
  const extra = recent.filter((item) => item.change === -gap)
  const double = extra.find((item, index) => {
    const older = extra[index + 1]
    return older && daysBetween(older.date, item.date) <= DOUBLE_DAYS
  })
  if (double) {
    clues.push({
      kind: 'double',
      title: double.title,
      amount: double.amount,
      date: double.date,
      otherDate: extra[extra.indexOf(double) + 1].date,
    })
  }

  const reversed = recent.find((item) => item.type !== 'transfer' && cents(item.change * 2) === -gap)
  if (reversed && reversed.type !== 'transfer') {
    const { title, amount, date, type } = reversed
    clues.push({ kind: 'reversed', title, amount, date, type })
  }

  const pending = double ? undefined : extra.find((item) => daysBetween(item.date, today) <= PENDING_DAYS)
  if (pending) {
    const { title, amount, date } = pending
    clues.push({ kind: 'pending', title, amount, date })
  }

  return clues
}

/** Les mouvements de ce compte pour ces dates, dans la page Transactions. */
export function clueLink(accountId: string, clue: { date: string; otherDate?: string }): string {
  const params = writeMovementFilters(new URLSearchParams(), {
    ...NO_FILTERS,
    accountId,
    from: clue.otherDate ?? clue.date,
    to: clue.date,
  })
  return `/transactions?${params}`
}
