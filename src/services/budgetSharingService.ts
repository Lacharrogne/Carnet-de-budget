import type { BudgetShare } from '../lib/budgetSharing'
import { supabase } from '../lib/supabaseClient'

type ShareRow = {
  owner_id: string
  member_id: string
  owner_email: string | null
  member_email: string | null
  created_at: string
}

/** Partages dont je fais partie (comme propriétaire ou comme invité). */
export async function fetchBudgetShares(): Promise<BudgetShare[]> {
  const { data, error } = await supabase.rpc('list_budget_shares')
  if (error) throw new Error(error.message)
  return ((data ?? []) as ShareRow[]).map((row) => ({
    ownerId: row.owner_id,
    memberId: row.member_id,
    ownerEmail: row.owner_email,
    memberEmail: row.member_email,
    createdAt: row.created_at,
  }))
}

/** Crée un lien d'invitation valable 7 jours, à usage unique. */
export async function createBudgetInvite(): Promise<string> {
  const { data, error } = await supabase.rpc('create_budget_invite')
  if (error) throw new Error(error.message)
  return String(data)
}

/** Accepte une invitation ; renvoie l'identifiant du carnet rejoint. */
export async function acceptBudgetInvite(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('accept_budget_invite', {
    invite_code: code,
  })
  if (error) throw new Error(error.message)
  return String(data)
}

/** Met fin à un partage (le propriétaire retire, ou l'invité quitte). */
export async function removeBudgetShare(ownerId: string, memberId: string) {
  const { error } = await supabase
    .from('budget_members')
    .delete()
    .eq('owner_id', ownerId)
    .eq('member_id', memberId)
  if (error) throw new Error(error.message)
}
