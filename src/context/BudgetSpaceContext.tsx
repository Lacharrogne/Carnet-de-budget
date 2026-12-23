import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import {
  inviteErrorMessage,
  resolveActiveOwner,
  type BudgetShare,
} from '../lib/budgetSharing'
import { keepSharesCopy, readSharesCopy } from '../lib/budgetCopy'
import { isNetworkDown } from '../lib/networkState'
import { clearPendingInvite, readPendingInvite } from '../lib/pendingInvite'
import {
  acceptBudgetInvite,
  createBudgetInvite,
  fetchBudgetShares,
  removeBudgetShare,
} from '../services/budgetSharingService'
import {
  BudgetSpaceContext,
  type BudgetSpaceValue,
  type JoinNotice,
} from './BudgetSpaceContextDefinition'
import { useAuth } from './useAuth'

/**
 * Budget à deux : quel carnet ouvrir.
 *
 * Tous les services du budget reçoivent l'identifiant du propriétaire du
 * carnet. Ce fournisseur décide lequel : le sien par défaut, ou celui d'un
 * proche qui l'a partagé. Les droits sont vérifiés par la base (RLS) — ici on
 * ne fait que choisir, et au moindre doute on revient au carnet personnel.
 */

const ACTIVE_OWNER_KEY = 'budget-active-owner'

function readStoredOwner(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_OWNER_KEY)
  } catch {
    return null
  }
}

function storeOwner(ownerId: string | null) {
  try {
    if (ownerId) window.localStorage.setItem(ACTIVE_OWNER_KEY, ownerId)
    else window.localStorage.removeItem(ACTIVE_OWNER_KEY)
  } catch {
    // Stockage indisponible : le choix ne survivra pas au rechargement.
  }
}

export function BudgetSpaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [shares, setShares] = useState<BudgetShare[]>([])
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [isSharingAvailable, setIsSharingAvailable] = useState(true)
  const [storedOwner, setStoredOwner] = useState<string | null>(readStoredOwner)
  const [joinNotice, setJoinNotice] = useState<JoinNotice | null>(null)

  const loadShares = useCallback(async (): Promise<BudgetShare[]> => {
    try {
      const next = await fetchBudgetShares()
      setShares(next)
      setIsSharingAvailable(true)
      if (userId) keepSharesCopy(userId, next)
      return next
    } catch (error) {
      const copy = userId ? readSharesCopy(userId) : null
      if (copy && isNetworkDown()) {
        // Sans réseau, on rouvre le même carnet : sinon une dépense notée pour
        // le budget à deux partirait dans le carnet personnel.
        setShares(copy)
        return copy
      }
      // Migration absente ou réseau coupé : on reste sur son propre carnet.
      console.warn('Partage du budget indisponible :', error)
      setShares([])
      setIsSharingAvailable(false)
      return []
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    async function init(currentUserId: string) {
      await loadShares()

      const code = readPendingInvite()
      if (code && !isNetworkDown()) {
        clearPendingInvite()
        try {
          const ownerId = await acceptBudgetInvite(code)
          const next = await loadShares()
          if (cancelled) return
          const joined = next.find(
            (share) =>
              share.ownerId === ownerId && share.memberId === currentUserId,
          )
          storeOwner(ownerId)
          setStoredOwner(ownerId)
          setJoinNotice({
            kind: 'joined',
            ownerEmail: joined?.ownerEmail ?? null,
          })
        } catch (error) {
          if (cancelled) return
          setJoinNotice({
            kind: 'error',
            message: inviteErrorMessage(
              error instanceof Error ? error.message : String(error),
            ),
          })
        }
      }

      if (!cancelled) setLoadedFor(currentUserId)
    }

    void init(userId)

    return () => {
      cancelled = true
    }
  }, [userId, loadShares])

  const isSpaceReady = !userId || loadedFor === userId

  const activeOwnerId = userId
    ? resolveActiveOwner(userId, storedOwner, shares)
    : null

  const isSharedView = Boolean(userId && activeOwnerId !== userId)

  const activeOwnerEmail = isSharedView
    ? (shares.find((share) => share.ownerId === activeOwnerId)?.ownerEmail ??
      null)
    : null

  const switchTo = useCallback(
    (ownerId: string) => {
      const next = ownerId === userId ? null : ownerId
      storeOwner(next)
      setStoredOwner(next)
    },
    [userId],
  )

  const refreshShares = useCallback(async () => {
    await loadShares()
  }, [loadShares])

  const removeShare = useCallback(
    async (ownerId: string, memberId: string) => {
      await removeBudgetShare(ownerId, memberId)
      await loadShares()
    },
    [loadShares],
  )

  const value = useMemo<BudgetSpaceValue>(
    () => ({
      activeOwnerId,
      isSharedView,
      activeOwnerEmail,
      isSpaceReady,
      shares,
      isSharingAvailable,
      joinNotice,
      dismissJoinNotice: () => setJoinNotice(null),
      switchTo,
      createInvite: createBudgetInvite,
      removeShare,
      refreshShares,
    }),
    [
      activeOwnerId,
      isSharedView,
      activeOwnerEmail,
      isSpaceReady,
      shares,
      isSharingAvailable,
      joinNotice,
      switchTo,
      removeShare,
      refreshShares,
    ],
  )

  return (
    <BudgetSpaceContext.Provider value={value}>
      {children}
    </BudgetSpaceContext.Provider>
  )
}
