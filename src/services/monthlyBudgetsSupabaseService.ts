import { readAllRows } from '../lib/readAllRows'
import { supabase } from '../lib/supabaseClient'
import type { BudgetCategoryId, MonthlyBudget } from '../types/budget'

type MonthlyBudgetRow = {
  id: string
  user_id: string
  category: BudgetCategoryId
  limit_amount: number | string
  month: string
}

function mapMonthlyBudgetFromRow(row: MonthlyBudgetRow): MonthlyBudget {
  return {
    id: row.id,
    category: row.category,
    limit: Number(row.limit_amount),
    month: row.month,
  }
}

export async function fetchMonthlyBudgets(userId: string) {
  const data = await readAllRows<MonthlyBudgetRow>((from, to) => supabase
      .from('monthly_budgets')
      .select('*')
      .eq('user_id', userId)
      .order('month', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to))

  return data.map((row) =>
    mapMonthlyBudgetFromRow(row as MonthlyBudgetRow),
  )
}

export async function saveMonthlyBudget(
  userId: string,
  category: BudgetCategoryId,
  limit: number,
  month: string,
) {
  // Modifier d'abord, créer seulement s'il n'y a rien : la table n'a pas de
  // contrainte unique (personne, catégorie, mois), donc un `upsert` y échoue.
  const { data: updated, error: updateError } = await supabase
    .from('monthly_budgets')
    .update({ limit_amount: limit })
    .eq('user_id', userId)
    .eq('category', category)
    .eq('month', month)
    .select('*')

  if (updateError) {
    throw updateError
  }

  if (updated && updated.length > 0) {
    return mapMonthlyBudgetFromRow(updated[0] as MonthlyBudgetRow)
  }

  const { data, error } = await supabase
    .from('monthly_budgets')
    .insert({ user_id: userId, category, limit_amount: limit, month })
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return mapMonthlyBudgetFromRow(data as MonthlyBudgetRow)
}

/**
 * Ajoute des budgets sans toucher à ceux qui existent. Le mois est relu en
 * base : une limite réglée sur un autre appareil, ou par l'autre personne du
 * budget à deux, ne doit pas être écrasée. Rend tous les budgets du mois.
 */
export async function addMissingMonthlyBudgets(userId: string, month: string, budgets: MonthlyBudget[]) {
  const { data: existing, error } = await supabase
    .from('monthly_budgets')
    .select('*')
    .eq('user_id', userId)
    .eq('month', month)

  if (error) throw error

  const rows = (existing ?? []) as MonthlyBudgetRow[]
  const known = new Set(rows.map((row) => row.category))
  const missing = budgets
    .filter((budget) => !known.has(budget.category))
    .map(({ category, limit }) => ({ user_id: userId, category, limit_amount: limit, month }))

  if (missing.length > 0) {
    // Une seule écriture : tout est repris, ou rien.
    const { data, error: insertError } = await supabase.from('monthly_budgets').insert(missing).select('*')
    if (insertError) throw insertError
    rows.push(...((data ?? []) as MonthlyBudgetRow[]))
  }

  return rows.map(mapMonthlyBudgetFromRow)
}

export async function removeMonthlyBudgetsForMonth(userId: string, month: string) {
  const { error } = await supabase
    .from('monthly_budgets')
    .delete()
    .eq('user_id', userId)
    .eq('month', month)

  if (error) {
    throw error
  }
}

/** Un seul budget : cette catégorie, ce mois. */
export async function removeMonthlyBudget(userId: string, category: BudgetCategoryId, month: string) {
  const { error } = await supabase
    .from('monthly_budgets')
    .delete()
    .eq('user_id', userId)
    .eq('category', category)
    .eq('month', month)

  if (error) throw error
}
