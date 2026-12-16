import { createContext } from 'react'

import type { BudgetShare } from '../lib/budgetSharing'

export type JoinNotice =
  | { kind: 'joined'; ownerEmail: string | null }
  | { kind: 'error'; message: string }

export type BudgetSpaceValue = {
  /** Identifiant du carnet affiché (le sien, ou celui d'un proche). */
  activeOwnerId: string | null
  /** Vrai quand on consulte le carnet de quelqu'un d'autre. */
  isSharedView: boolean
  /** E-mail du propriétaire du carnet partagé affiché. */
  activeOwnerEmail: string | null
  /** Vrai une fois les partages connus (ou leur lecture abandonnée). */
  isSpaceReady: boolean
  shares: BudgetShare[]
  /** Faux si la base ne connaît pas encore le partage (migration absente). */
  isSharingAvailable: boolean
  joinNotice: JoinNotice | null
  dismissJoinNotice: () => void
  switchTo: (ownerId: string) => void
  createInvite: () => Promise<string>
  removeShare: (ownerId: string, memberId: string) => Promise<void>
  refreshShares: () => Promise<void>
}

export const BudgetSpaceContext = createContext<BudgetSpaceValue | null>(null)
