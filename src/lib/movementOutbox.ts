import { cents } from './amounts'
import type { SavedMovement } from './movementSaver'
import { getTransactionBalanceUpdates, mergeBalanceUpdates } from './transactionEffects'
import type { Account, Transaction } from '../types/budget'

/**
 * Mouvements notés sans réseau, envoyés plus tard, **jamais comptés deux fois**.
 *
 * Un mouvement s'enregistre en deux temps : la ligne, puis le solde de chaque
 * compte. Le réseau peut tomber entre les deux, ou après l'écriture mais avant
 * la réponse. On note donc sur l'appareil, **avant** chaque écriture, ce qu'on
 * s'apprête à faire :
 * - la ligne porte un identifiant choisi ici : la renvoyer ne la double pas ;
 * - chaque solde est changé « de X à Y » seulement s'il vaut encore X. En
 *   reprenant, un solde à Y est déjà fait, un solde à X reste à faire. Toute
 *   autre valeur est un doute : on le signale au lieu de deviner.
 *
 * Depuis la migration 0031, `saveWhole` écrit tout en une fois et ce détour ne
 * sert plus. Il reste pour une base sans la fonction, et pour finir un envoi
 * commencé avant elle : on ne change jamais de méthode en cours de route.
 */
export type BalanceStep = {
  accountId: string
  amount: number
  from?: number
  to?: number
  done?: boolean
}

export type OutboxEntry = {
  ownerId: string
  transaction: Transaction
  steps: BalanceStep[]
  /** Un envoi a commencé : la base connaît peut-être déjà ce mouvement. */
  isSent: boolean
  isInserted: boolean
  /** Envoyé d'un seul bloc (`saveWhole`) : le renvoyer tel quel ne compte rien deux fois. */
  isWhole?: boolean
  /** La base a refusé ce mouvement : il ne partira pas tel quel. */
  isRefused?: boolean
}

export type FlushResult = {
  saved: OutboxEntry[]
  /** Enregistrés, mais dont un solde est à vérifier. */
  doubtful: OutboxEntry[]
  refused: { entry: OutboxEntry; error: unknown }[]
  /** Déjà notés depuis un autre appareil (même échéance) : rien n'a été écrit ici. */
  duplicates: OutboxEntry[]
  /** Derniers soldes écrits. */
  balances: Record<string, number>
  /** Ce qui a interrompu l'envoi : il reprendra. */
  error?: unknown
}

type OutboxOptions = {
  /** Écrit la ligne et les soldes ensemble ; `null` si la base ne sait pas le faire. */
  saveWhole?: (ownerId: string, transaction: Transaction) => Promise<SavedMovement | null>
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  insert: (ownerId: string, transaction: Transaction) => Promise<unknown>
  readAccounts: (ownerId: string) => Promise<Pick<Account, 'id' | 'balance'>[]>
  /** Écrit `to` si le solde vaut encore `from` ; rend `false` sinon. */
  changeBalance: (accountId: string, from: number, to: number) => Promise<boolean>
  /** Un seul envoi à la fois, tous onglets confondus. */
  lock?: <T>(run: () => Promise<T>) => Promise<T>
}

const MAX_TRIES = 5
const codeOf = (error: unknown) => String((error as { code?: unknown } | null)?.code ?? '')
/** Valeur ou droit refusé par la base : réessayer ne changera rien. */
const isRefusal = (error: unknown) => /^((2[23]|42)[0-9A-Z]{3}|PGRST[12]\d\d)$/.test(codeOf(error))
const isAlreadyThere = (error: unknown) => codeOf(error) === '23505'

export function toSteps(transaction: Transaction): BalanceStep[] {
  return mergeBalanceUpdates(getTransactionBalanceUpdates(transaction))
}

/** Un mouvement lié à une dette ou une épargne touche d'autres montants : il demande du réseau. */
export function canWait(transaction: Transaction): boolean {
  return (
    !transaction.linkedDebtId && !transaction.linkedSavingGoalId && !transaction.linkedSinkingFundId
  )
}

/** Mouvements à afficher : ceux qui attendent d'être envoyés d'abord, les derniers notés en tête. */
export function withWaitingMovements(transactions: Transaction[], waiting: OutboxEntry[]): Transaction[] {
  if (waiting.length === 0) return transactions
  const ids = new Set(waiting.map((entry) => entry.transaction.id))
  return [
    ...waiting.map((entry) => entry.transaction).reverse(),
    ...transactions.filter((transaction) => !ids.has(transaction.id)),
  ]
}

/** Soldes tels qu'ils seront une fois tout envoyé. */
export function withWaitingBalances(accounts: Account[], entries: OutboxEntry[]): Account[] {
  const steps = entries.filter((entry) => !entry.isRefused).flatMap((entry) => entry.steps)
  if (steps.length === 0) return accounts
  return accounts.map((account) => {
    const missing = steps.filter(
      (step) => step.accountId === account.id && !step.done && step.to !== account.balance,
    )
    if (missing.length === 0) return account
    return {
      ...account,
      balance: cents(missing.reduce((sum, step) => sum + step.amount, account.balance)),
    }
  })
}

export function createMovementOutbox({
  saveWhole,
  storage,
  insert,
  readAccounts,
  changeBalance,
  lock = (run) => run(),
}: OutboxOptions) {
  const keyOf = (userId: string) => `cb-waiting:${userId}`

  function list(userId: string): OutboxEntry[] {
    try {
      return JSON.parse(storage.getItem(keyOf(userId)) ?? '[]') as OutboxEntry[]
    } catch {
      return []
    }
  }

  /** Lève une erreur si l'appareil n'a plus de place : rien ne doit partir sans trace. */
  function write(userId: string, entries: OutboxEntry[]) {
    if (entries.length === 0) storage.removeItem(keyOf(userId))
    else storage.setItem(keyOf(userId), JSON.stringify(entries))
  }
  const put = (userId: string, entry: OutboxEntry) =>
    write(
      userId,
      list(userId).map((item) => (item.transaction.id === entry.transaction.id ? entry : item)),
    )
  const drop = (userId: string, id: string) =>
    write(
      userId,
      list(userId).filter((item) => item.transaction.id !== id),
    )

  /** Rend `false` si un des soldes est à vérifier. */
  async function applySteps(userId: string, entry: OutboxEntry, balances: Record<string, number>) {
    let isSure = true
    for (const step of entry.steps) {
      for (let tries = 0; !step.done; tries += 1) {
        const accounts = await readAccounts(entry.ownerId)
        const current = accounts.find((account) => account.id === step.accountId)?.balance
        if (current === undefined || (step.from !== undefined && current === step.to)) {
          // Compte supprimé depuis, ou solde déjà écrit.
          step.done = true
        } else if (step.from !== undefined && current !== step.from) {
          isSure = false
          step.done = true
        } else {
          step.from = current
          step.to = cents(current + step.amount)
          put(userId, entry)
          if (await changeBalance(step.accountId, step.from, step.to)) {
            step.done = true
            balances[step.accountId] = step.to
          } else {
            // Changé par quelqu'un d'autre entre-temps : rien n'a été écrit.
            delete step.from
            delete step.to
            if (tries >= MAX_TRIES) {
              isSure = false
              step.done = true
            }
          }
        }
        put(userId, entry)
      }
    }
    return isSure
  }

  async function sendAll(userId: string): Promise<FlushResult> {
    const result: FlushResult = { saved: [], doubtful: [], refused: [], duplicates: [], balances: {} }
    // Relu à chaque tour : un autre onglet a pu avancer.
    for (;;) {
      const entry = list(userId).find((item) => !item.isRefused)
      if (!entry) return result
      try {
        if (saveWhole && (!entry.isSent || entry.isWhole)) {
          entry.isSent = true
          entry.isWhole = true
          put(userId, entry)
          const whole = await saveWhole(entry.ownerId, entry.transaction)
          if (whole) {
            drop(userId, entry.transaction.id)
            Object.assign(result.balances, whole.accounts)
            // Peut différer du nôtre si un autre appareil a noté la même échéance.
            result.saved.push({ ...entry, transaction: whole.transaction ?? entry.transaction })
            continue
          }
          // Rien n'a été écrit : on reprend par l'ancien chemin.
          entry.isSent = false
          entry.isWhole = false
        }
        if (!entry.isInserted) {
          const wasSent = entry.isSent
          entry.isSent = true
          put(userId, entry)
          let isElsewhere = false
          await insert(entry.ownerId, entry.transaction).catch((error) => {
            if (!isAlreadyThere(error)) throw error
            // Connu dès le premier essai : un autre appareil l'a créé, et a changé les soldes.
            isElsewhere = !wasSent
          })
          if (isElsewhere) {
            drop(userId, entry.transaction.id)
            result.duplicates.push(entry)
            continue
          }
          entry.isInserted = true
          put(userId, entry)
        }
        const isSure = await applySteps(userId, entry, result.balances)
        drop(userId, entry.transaction.id)
        ;(isSure ? result.saved : result.doubtful).push(entry)
      } catch (error) {
        if (!isRefusal(error)) return { ...result, error }
        if (entry.isInserted) {
          drop(userId, entry.transaction.id)
          result.doubtful.push(entry)
        } else {
          entry.isRefused = true
          put(userId, entry)
          result.refused.push({ entry, error })
        }
      }
    }
  }

  const isUntouched = (entry: OutboxEntry) => !entry.isSent || entry.isRefused

  return {
    list,

    add(userId: string, ownerId: string, transaction: Transaction) {
      // Une échéance garde le même identifiant : un second appui ne compte pas.
      if (list(userId).some((item) => item.transaction.id === transaction.id)) return
      const entry: OutboxEntry = {
        ownerId,
        transaction,
        steps: toSteps(transaction),
        isSent: false,
        isInserted: false,
      }
      write(userId, [...list(userId), entry])
    },

    /** Corrige un mouvement pas encore parti ; `false` si son envoi a commencé. */
    replace(userId: string, transaction: Transaction): boolean {
      const entry = list(userId).find((item) => item.transaction.id === transaction.id)
      if (!entry || !isUntouched(entry)) return false
      put(userId, {
        ownerId: entry.ownerId,
        transaction,
        steps: toSteps(transaction),
        isSent: false,
        isInserted: false,
      })
      return true
    },

    /** Retire un mouvement pas encore parti ; `false` si son envoi a commencé. */
    remove(userId: string, id: string): boolean {
      const entry = list(userId).find((item) => item.transaction.id === id)
      if (!entry || !isUntouched(entry)) return false
      drop(userId, id)
      return true
    },

    flush: (userId: string) => lock(() => sendAll(userId)),
  }
}
