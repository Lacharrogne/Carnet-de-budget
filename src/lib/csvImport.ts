import type { Transaction } from '../types/budget'
import { cents } from './amounts'
import { splitTickets } from './splitMovement'

/**
 * Lecture d'un relevé bancaire CSV (sans dépendance).
 *
 * Les banques exportent des formats variés : séparateur `;` ou `,`, montants
 * « 1 234,56 » ou « 1,234.56 », colonnes Débit/Crédit séparées, dates FR ou
 * ISO. On détecte au mieux et on laisse l'utilisateur ajuster le mappage.
 */

export type ParsedCsv = {
  headers: string[]
  rows: string[][]
  delimiter: string
}

const DELIMITERS = [';', ',', '\t', '|']

function detectDelimiter(firstLine: string): string {
  let best = ';'
  let bestCount = -1
  for (const delimiter of DELIMITERS) {
    const count = firstLine.split(delimiter).length
    if (count > bestCount) {
      bestCount = count
      best = delimiter
    }
  }
  return best
}

/** Découpe tout le texte : une cellule entre guillemets peut contenir un retour à la ligne. */
function splitRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let cells: string[] = []
  let current = ''
  let inQuotes = false

  const endCell = () => {
    cells.push(current.replace(/\s+/g, ' ').trim())
    current = ''
  }
  const endRow = () => {
    endCell()
    if (cells.some(Boolean)) rows.push(cells)
    cells = []
  }

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (inQuotes) {
      if (char !== '"') current += char
      else if (text[i + 1] === '"') {
        current += '"'
        i += 1
      } else inQuotes = false
    } else if (char === '"' && current.trim() === '') {
      inQuotes = true
    } else if (char === delimiter) endCell()
    else if (char === '\n') endRow()
    else current += char
  }
  endRow()
  return rows
}

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/**
 * La ligne de titres. Beaucoup de banques écrivent d'abord le nom du compte,
 * le solde et la période : les vrais titres viennent quelques lignes plus bas.
 */
function findHeader(rows: string[][]): number {
  const index = rows.slice(0, 30).findIndex((cells) => {
    const names = cells.map(plain)
    return (
      cells.length >= 3 &&
      names.some((name) => /\bdate\b/.test(name)) &&
      names.some((name) => /montant|amount|debit|credit|libelle|label|description/.test(name)) &&
      !names.some((name) => /^[-+]?\d+[.,]\d{2}$/.test(name))
    )
  })
  return Math.max(0, index)
}

export function parseCsv(text: string): ParsedCsv {
  // Retire un éventuel BOM, normalise les fins de ligne.
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const lines = clean.split('\n').filter((line) => line.trim().length > 0).slice(0, 40)
  if (lines.length === 0) return { headers: [], rows: [], delimiter: ';' }

  // Le bon séparateur est celui de la ligne la plus découpée, pas de la première.
  const widest = lines.reduce((best, line) => {
    const width = (value: string) => Math.max(...DELIMITERS.map((mark) => value.split(mark).length))
    return width(line) > width(best) ? line : best
  })
  const delimiter = detectDelimiter(widest)
  const all = splitRows(clean, delimiter)
  const header = findHeader(all)

  return { headers: all[header] ?? [], rows: all.slice(header + 1), delimiter }
}

/** Texte du fichier : UTF-8, sinon l'encodage de Windows que gardent bien des banques. */
export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

/**
 * Parse un montant provenant d'un relevé (formats FR/US, parenthèses = négatif).
 * Renvoie `null` si non interprétable.
 */
export function parseAmountFlexible(raw: string): number | null {
  if (!raw) return null

  // U+2212 : le vrai signe moins, écrit par certains exports.
  let value = raw.trim().replace(/\u2212/g, '-')
  let negative = false

  // Parenthèses comptables : (12,00) = -12,00
  if (/^\(.*\)$/.test(value)) {
    negative = true
    value = value.slice(1, -1)
  }

  // Retire symboles monétaires et espaces (y compris insécables).
  value = value.replace(/EUR|USD|GBP|CHF|CAD|[€$£\s]/gi, '')

  if (value.includes('-')) negative = true
  value = value.replace(/[+-]/g, '')

  if (!value) return null

  const hasComma = value.includes(',')
  const hasDot = value.includes('.')

  if (hasComma && hasDot) {
    // Le dernier séparateur est le décimal ; l'autre sépare les milliers.
    if (value.lastIndexOf(',') > value.lastIndexOf('.')) {
      value = value.replace(/\./g, '').replace(',', '.')
    } else {
      value = value.replace(/,/g, '')
    }
  } else if (hasComma) {
    value = value.replace(',', '.')
  }

  const parsed = Number(value)
  if (Number.isNaN(parsed)) return null

  return negative ? -parsed : parsed
}

/** Le jour existe-t-il ? Un 31/02 ferait refuser la transaction par la base. */
function existingDay(key: string): string | null {
  const date = new Date(`${key}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === key ? key : null
}

/** Parse une date FR/ISO vers « YYYY-MM-DD ». Renvoie `null` si illisible ou impossible. */
export function parseDateFlexible(raw: string): string | null {
  if (!raw) return null
  const value = raw.trim()

  // ISO : YYYY-MM-DD (ou avec heure).
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return existingDay(`${iso[1]}-${iso[2]}-${iso[3]}`)

  // FR : DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (année sur 2 ou 4 chiffres).
  const fr = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (fr) {
    const day = fr[1].padStart(2, '0')
    const month = fr[2].padStart(2, '0')
    let year = fr[3]
    if (year.length === 2) year = `20${year}`
    return existingDay(`${year}-${month}-${day}`)
  }

  return null
}

/** Première colonne dont le titre contient un des mots, le premier mot étant le plus sûr. */
export function guessColumn(headers: string[], candidates: string[], excluded?: RegExp): number {
  const names = headers.map(plain)
  for (const candidate of candidates) {
    const index = names.findIndex((name) => name.includes(candidate) && !excluded?.test(name))
    if (index >= 0) return index
  }
  return -1
}

export type CsvColumns = { date: number; label: number; amount: number; debit: number; credit: number }

/** Colonnes probables. « Date de valeur » n'est pas un montant, « Date opération » n'est pas un libellé. */
export function guessColumns(headers: string[]): CsvColumns {
  return {
    date: guessColumn(headers, ['date operation', "date d'operation", 'date de l', 'date comptable', 'date']),
    label: guessColumn(headers, ['libelle', 'label', 'intitule', 'description', 'nature', 'operation', 'detail'], /date|type|montant|reference/),
    amount: guessColumn(headers, ['montant', 'amount', 'valeur'], /date|devise|currency/),
    debit: guessColumn(headers, ['debit'], /date|libelle|compte/),
    credit: guessColumn(headers, ['credit'], /date|libelle|compte/),
  }
}

type Known = Pick<Transaction, 'accountId' | 'toAccountId' | 'date' | 'amount' | 'type'> & { id?: string; title?: string }

/** Un ticket réparti est une seule ligne sur le relevé : ses morceaux laissent place au total. */
export function asOnStatement(transactions: Known[]): Known[] {
  const days = new Map<string, (Known & { title: string })[]>()
  for (const item of transactions) {
    if (item.type !== 'expense' || !item.title) continue
    const day = `${item.accountId}|${item.date}`
    days.set(day, [...(days.get(day) ?? []), { ...item, title: item.title }])
  }
  const tickets = [...days.values()].flatMap((day) => splitTickets(day))
  const pieces = new Set(tickets.flatMap((ticket) => ticket.pieces.map((item) => item.id)))
  return [
    ...transactions.filter((item) => !item.id || !pieces.has(item.id)),
    ...tickets.map((ticket) => ({ ...ticket.pieces[0], amount: cents(ticket.amount) })),
  ]
}

/**
 * Lignes du relevé déjà notées sur ce compte : même jour, même montant, même
 * sens. Deux cafés à 2 € le même jour ne masquent que s'ils sont notés deux fois.
 * Un ticket réparti entre plusieurs catégories compte pour son total.
 */
export function findKnownRows(
  rows: { index: number; date: string; amount: number; type: string }[],
  transactions: Known[],
  accountId: string,
): Set<number> {
  const key = (item: { date: string; amount: number; type: string }) =>
    `${item.date}|${Math.round(item.amount * 100)}|${item.type}`
  const left = new Map<string, number>()
  for (const transaction of asOnStatement(transactions)) {
    // Un virement est une sortie sur un compte et une entrée sur l'autre.
    const isEntry = transaction.toAccountId === accountId
    if (transaction.accountId !== accountId && !isEntry) continue
    const known = key({ ...transaction, type: isEntry || transaction.type === 'income' ? 'income' : 'expense' })
    left.set(known, (left.get(known) ?? 0) + 1)
  }
  const found = new Set<number>()
  for (const row of rows) {
    const count = left.get(key(row)) ?? 0
    if (count === 0) continue
    left.set(key(row), count - 1)
    found.add(row.index)
  }
  return found
}
