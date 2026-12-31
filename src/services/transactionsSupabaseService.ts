import { readAllRows } from '../lib/readAllRows'
import type { MovementAction, SavedMovement } from '../lib/movementSaver'
import type { SavingKind } from '../lib/savings'
import { supabase } from '../lib/supabaseClient'
import type {
  BudgetCategoryId,
  Transaction,
  TransactionType,
} from '../types/budget'

type TransactionRow = {
  id: string
  user_id: string
  account_id: string
  to_account_id: string | null
  linked_debt_id: string | null
  linked_saving_goal_id: string | null
  linked_sinking_fund_id: string | null
  saving_ref?: string | null
  title: string
  amount: number | string
  type: TransactionType
  category: BudgetCategoryId
  date: string
  note: string | null
  is_recurring: boolean
}

function mapTransactionFromRow(row: TransactionRow): Transaction {
  return {
    id: row.id,
    title: row.title,
    amount: Number(row.amount),
    type: row.type,
    category: row.category,
    accountId: row.account_id,
    toAccountId: row.to_account_id ?? undefined,
    linkedDebtId: row.linked_debt_id ?? undefined,
    linkedSavingGoalId: row.linked_saving_goal_id ?? undefined,
    linkedSinkingFundId: row.linked_sinking_fund_id ?? undefined,
    savingRef: row.saving_ref ?? undefined,
    date: row.date,
    note: row.note ?? undefined,
    isRecurring: row.is_recurring,
  }
}

function toColumns(transaction: Transaction) {
  const isTransfer = transaction.type === 'transfer'

  return {
    account_id: transaction.accountId,
    to_account_id: isTransfer ? transaction.toAccountId ?? null : null,
    linked_debt_id: transaction.linkedDebtId ?? null,
    linked_saving_goal_id: transaction.linkedSavingGoalId ?? null,
    linked_sinking_fund_id: transaction.linkedSinkingFundId ?? null,
    title: transaction.title,
    amount: transaction.amount,
    type: transaction.type,
    category: transaction.category,
    date: transaction.date,
    note: transaction.note ?? null,
    is_recurring: isTransfer ? false : transaction.isRecurring ?? false,
  }
}

export async function fetchTransactions(userId: string) {
  const data = await readAllRows<TransactionRow>((from, to) => supabase
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to))

  return data.map((row) =>
    mapTransactionFromRow(row as TransactionRow),
  )
}

const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)

export async function createTransaction(
  userId: string,
  transaction: Transaction,
) {
  const { data, error } = await supabase
    .from('transactions')
    .insert({
      // Choisi ici : renvoyer un mouvement dont la réponse s'est perdue ne le double pas.
      ...(isUuid(transaction.id) ? { id: transaction.id } : {}),
      user_id: userId,
      ...toColumns(transaction),
    })
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return mapTransactionFromRow(data as TransactionRow)
}

export async function editTransaction(transaction: Transaction) {
  const { data, error } = await supabase
    .from('transactions')
    .update(toColumns(transaction))
    .eq('id', transaction.id)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return mapTransactionFromRow(data as TransactionRow)
}

/** Rend `false` si la transaction n'existait déjà plus. */
export async function removeTransaction(transactionId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', transactionId)
    .select('id')

  if (error) {
    throw error
  }

  return (data ?? []).length > 0
}

type SavedMovementRow = Omit<SavedMovement, 'transaction' | 'status'> & {
  status: SavedMovement['status']
  transaction: TransactionRow | null
}

/** Un mouvement et ses soldes en une seule écriture (migration 0031). */
export async function sendMovement(
  ownerId: string,
  id: string,
  action: MovementAction,
  transaction: Transaction | null,
): Promise<SavedMovement> {
  const { data, error } = await supabase.rpc('save_movement', {
    p_owner: ownerId,
    p_id: id,
    p_action: action,
    p_row: transaction ? toColumns(transaction) : null,
  })

  if (error) {
    throw error
  }

  const { status, transaction: row, accounts, debts, goals, funds } = data as Partial<SavedMovementRow>

  return {
    status: status ?? 'saved',
    transaction: row ? mapTransactionFromRow(row) : null,
    accounts: accounts ?? {},
    debts: debts ?? {},
    goals: goals ?? {},
    funds: funds ?? {},
  }
}

export type ReleaseResult = {
  /** `already` : rendu lors d'un envoi précédent. `changed` : la somme n'est plus celle annoncée. */
  status: 'saved' | 'already' | 'changed' | 'missing'
  transactions: Transaction[]
  accounts: Record<string, number>
  /** Ce qui reste dans l'objectif ou le fonds. */
  current: number
}

/** Rend l'argent d'un objectif ou d'un fonds, puis le supprime si demandé : tout passe, ou rien (migration 0038). */
export async function sendRelease(
  ownerId: string,
  request: { kind: SavingKind; id: string; amount: number; moves: Transaction[]; isDeleted: boolean },
): Promise<ReleaseResult> {
  const { data, error } = await supabase.rpc('release_savings', {
    p_owner: ownerId,
    p_kind: request.kind,
    p_id: request.id,
    p_amount: request.amount,
    p_moves: request.moves.map((move) => ({ id: move.id, ...toColumns(move) })),
    p_delete: request.isDeleted,
  })

  if (error) {
    throw error
  }

  const result = data as Partial<Omit<ReleaseResult, 'transactions'>> & { transactions?: TransactionRow[] }

  return {
    status: result.status ?? 'saved',
    transactions: (result.transactions ?? []).map(mapTransactionFromRow),
    accounts: result.accounts ?? {},
    current: Number(result.current ?? 0),
  }
}
