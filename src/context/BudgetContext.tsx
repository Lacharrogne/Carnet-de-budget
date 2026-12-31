import { cents, MAX_AMOUNT } from '../lib/amounts'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  createAccount,
  editAccount,
  changeAccountBalance,
  fetchAccounts,
  editAccountClosing,
  isAccountUsed,
  removeAccount,
} from '../services/accountsSupabaseService'
import { editDebt, fetchDebts } from '../services/debtsSupabaseService'
import {
  editSavingGoal,
  editSinkingFund,
  fetchSavingGoals,
  fetchSinkingFunds,
} from '../services/goalsSupabaseService'
import { fetchInvestments } from '../services/investmentsSupabaseService'
import { fetchMonthlyBudgets } from '../services/monthlyBudgetsSupabaseService'
import {
  fetchRecurringPayments,
} from '../services/recurringPaymentsSupabaseService'
import {
  createTransaction,
  editTransaction,
  fetchTransactions,
  removeTransaction,
  sendMovement,
} from '../services/transactionsSupabaseService'
import type {
  Account,
  MonthlyBudget,
  RecurringPayment,
  SavingGoal,
  SinkingFund,
  Transaction,
} from '../types/budget'
import type { Debt } from '../types/debt'
import type { Investment } from '../types/investment'
import {
  BudgetContext,
  type BudgetContextValue,
} from './BudgetContextDefinition'
import { createDebtActions } from './budget/debtActions'
import { createGoalActions } from './budget/goalActions'
import { createInvestmentActions } from './budget/investmentActions'
import { createMonthlyBudgetActions } from './budget/monthlyBudgetActions'
import { createRecurringActions } from './budget/recurringActions'
import type { BudgetActionTools } from './budget/budgetActionTools'
import { PARTIAL_SAVE_MESSAGE } from './budget/budgetMessages'
import { useAuth } from './useAuth'
import { useBudgetSpace } from './useBudgetSpace'
import { useDemoMode } from './DemoModeContext'
import * as demoData from '../data/budgetDemoData'
import { keepBudgetCopy, readBudgetCopy, type BudgetLists } from '../lib/budgetCopy'
import { isNetworkDown } from '../lib/networkState'
import { createMovementSaver, withAmounts, type SavedMovement } from '../lib/movementSaver'
import { onReturn } from '../lib/onReturn'
import {
  canWait,
  createMovementOutbox,
  withWaitingBalances,
  withWaitingMovements,
  type OutboxEntry,
} from '../lib/movementOutbox'
import { saveAdvice } from '../lib/saveAdvice'
import { floorProblem, typedBalanceProblem } from '../lib/accountFloor'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import { UserPlus } from 'lucide-react'
import {
  type BalanceUpdate,
  type DebtRemainingUpdate,
  type SavingGoalAmountUpdate,
  type SinkingFundAmountUpdate,
  clampAmount,
  hydrateTransactionForBalance,
  mergeBalanceUpdates,
  reverseBalanceUpdates,
  getTransactionBalanceUpdates,
  updateAccountBalancesInList,
  mergeDebtRemainingUpdates,
  getDebtRemainingUpdatesForTransaction,
  mergeSavingGoalAmountUpdates,
  getSavingGoalAmountUpdatesForTransaction,
  mergeSinkingFundAmountUpdates,
  getSinkingFundAmountUpdatesForTransaction,
} from '../lib/transactionEffects'

const COPY_MESSAGE =
  'Vous voyez une copie de votre carnet : cette modification demande du réseau. Réessayez une fois la connexion revenue.'
const REFRESHED_MESSAGE =
  'Votre carnet vient d’être remis à jour. Vérifiez les montants, puis réessayez.'
const WAITING_MESSAGE =
  'Des mouvements attendent encore d’être envoyés. Réessayez une fois le réseau revenu.'
const SENDING_MESSAGE =
  'Ce mouvement est en cours d’envoi. Modifiez-le une fois le réseau revenu.'

/** Utilisables sur une copie : le reste repartirait de montants périmés. */
const ALLOWED_ON_COPY = new Set(['confirmRecurringPayment', 'addTransaction', 'updateTransaction', 'deleteTransaction', 'clearBudgetError'])
/** Écrivent un solde entier : ils effaceraient un mouvement encore en attente. */
const REPLACES_BALANCES = new Set(['updateAccount', 'updateAccountBalance', 'deleteAccount', 'setAccountClosed'])

/** Sans réponse au-delà, on montre la copie en attendant. */
const DEMO_OWNER = 'demo'
const LOAD_PATIENCE_MS = 4_000
/** Sans réponse au-delà, le formulaire se ferme et l'envoi continue derrière. */
const SAVE_PATIENCE_MS = 6_000
const RETRY_MS = 45_000

async function fetchLists(ownerId: string): Promise<BudgetLists> {
  const [
    accounts,
    transactions,
    monthlyBudgets,
    recurringPayments,
    savingGoals,
    sinkingFunds,
    debts,
    investments,
  ] = await Promise.all([
    fetchAccounts(ownerId),
    fetchTransactions(ownerId),
    fetchMonthlyBudgets(ownerId),
    fetchRecurringPayments(ownerId),
    fetchSavingGoals(ownerId),
    fetchSinkingFunds(ownerId),
    fetchDebts(ownerId),
    fetchInvestments(ownerId),
  ])
  return {
    accounts,
    transactions,
    monthlyBudgets,
    recurringPayments,
    savingGoals,
    sinkingFunds,
    debts,
    investments,
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

let lastSending: Promise<unknown> = Promise.resolve()

const saver = createMovementSaver({ send: sendMovement, newId: () => crypto.randomUUID() })

const outbox = createMovementOutbox({
  saveWhole: (ownerId, transaction) => saver.save(ownerId, transaction.id, 'create', transaction),
  storage: window.localStorage,
  insert: createTransaction,
  readAccounts: fetchAccounts,
  changeBalance: changeAccountBalance,
  lock: (run) => {
    const alone = () =>
      navigator.locks ? navigator.locks.request('cb-outbox', run) : run()
    const sending = lastSending.then(alone, alone)
    lastSending = sending
    return sending as ReturnType<typeof run>
  },
})

export function BudgetProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { isDemo, exitDemo } = useDemoMode()
  // Budget à deux : le carnet ouvert peut être celui d'un proche. Tous les
  // services reçoivent donc l'identifiant du propriétaire du carnet affiché.
  const { activeOwnerId, isSpaceReady } = useBudgetSpace()
  const budgetOwnerId = activeOwnerId ?? user?.id ?? ''
  // Invitation affichée quand on tente d'enregistrer pendant la démo.
  const [isDemoPromptOpen, setIsDemoPromptOpen] = useState(false)

  // Carnet dont les données sont arrivées : une simple relecture ne remet pas l'écran de chargement.
  const [openedOwner, setOpenedOwner] = useState<string | null>(null)
  const [hasLoadFailed, setHasLoadFailed] = useState(false)
  const [budgetError, setBudgetError] = useState('')

  const [accounts, setAccounts] = useState<Account[]>([])
  // Soldes les plus récents : pendant un import, les mouvements s'enchaînent
  // sans attendre un nouveau rendu, et chacun doit repartir du solde précédent.
  const latestAccounts = useRef(accounts)
  useEffect(() => {
    latestAccounts.current = accounts
  }, [accounts])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [monthlyBudgets, setMonthlyBudgets] = useState<MonthlyBudget[]>([])
  const [recurringPayments, setRecurringPayments] = useState<
    RecurringPayment[]
  >([])
  const [savingGoals, setSavingGoals] = useState<SavingGoal[]>([])
  const [sinkingFunds, setSinkingFunds] = useState<SinkingFund[]>([])
  const [debts, setDebts] = useState<Debt[]>([])
  const [investments, setInvestments] = useState<Investment[]>([])

  const userId = user?.id ?? ''
  const [isCopy, setIsCopy] = useState(false)
  /** Carnet dont les listes affichées viennent du compte (et non d'une copie). */
  const [liveOwner, setLiveOwner] = useState('')
  const [waiting, setWaiting] = useState<OutboxEntry[]>([])
  /** Envois en cours : montrés « à envoyer » seulement s'ils traînent. */
  const settling = useRef(new Set<string>())
  /** Compte les écritures : une lecture commencée avant l'une d'elles est à refaire. */
  const writes = useRef(0)
  const reload = useRef<() => Promise<boolean>>(async () => false)
  const openOwner = useRef(budgetOwnerId)
  useEffect(() => {
    openOwner.current = budgetOwnerId
  }, [budgetOwnerId])

  const showWaiting = useCallback(() => {
    setWaiting(
      userId
        ? outbox.list(userId).filter((entry) => !settling.current.has(entry.transaction.id))
        : [],
    )
  }, [userId])

  /** Envoie les mouvements en attente et reporte à l'écran ce qui est parti. */
  const sendWaiting = useCallback(async () => {
    if (!userId || outbox.list(userId).length === 0) return null
    const result = await outbox.flush(userId)
    const sent = [...result.saved, ...result.doubtful]
    if (sent.length > 0) {
      writes.current += 1
      const here = sent
        .filter((entry) => entry.ownerId === openOwner.current)
        .map((entry) => entry.transaction)
      setTransactions((current) => [
        ...here.filter((item) => !current.some((known) => known.id === item.id)).reverse(),
        ...current,
      ])
      const withBalances = (list: Account[]) =>
        list.map((account) =>
          account.id in result.balances
            ? { ...account, balance: result.balances[account.id] }
            : account,
        )
      latestAccounts.current = withBalances(latestAccounts.current)
      setAccounts(withBalances)
    }
    if (result.doubtful.length > 0) setBudgetError(PARTIAL_SAVE_MESSAGE)
    showWaiting()
    // Déjà noté ailleurs : on affiche ce que contient le compte.
    if (result.duplicates.length > 0) void reload.current()
    return result
  }, [userId, showWaiting])

  // Copie du carnet, tenue à jour après chaque changement confirmé.
  useEffect(() => {
    if (!userId || isCopy || liveOwner !== budgetOwnerId) return
    const timer = setTimeout(
      () =>
        keepBudgetCopy(userId, budgetOwnerId, {
          accounts,
          transactions,
          monthlyBudgets,
          recurringPayments,
          savingGoals,
          sinkingFunds,
          debts,
          investments,
        }),
      300,
    )
    return () => clearTimeout(timer)
  }, [
    userId,
    budgetOwnerId,
    isCopy,
    liveOwner,
    accounts,
    transactions,
    monthlyBudgets,
    recurringPayments,
    savingGoals,
    sinkingFunds,
    debts,
    investments,
  ])

  // Reprise : réseau revenu, ou de temps en temps (« online » manque souvent).
  const hasWaiting = waiting.some((entry) => !entry.isRefused)
  useEffect(() => {
    if (!userId) return
    const resume = async () => {
      if (!navigator.onLine) return
      await sendWaiting()
      if (isCopy) await reload.current()
    }
    const onOnline = () => void resume()
    window.addEventListener('online', onOnline)
    const timer =
      isCopy || hasWaiting
        ? window.setInterval(() => {
            if (document.visibilityState === 'visible') void resume()
          }, RETRY_MS)
        : undefined
    return () => {
      window.removeEventListener('online', onOnline)
      window.clearInterval(timer)
    }
  }, [userId, isCopy, hasWaiting, sendWaiting])

  /** Affiche le problème et le rend au formulaire, qui reste ouvert avec la saisie. */
  function fail(message: string) {
    setBudgetError(message)
    return message
  }

  const waitingHere = useMemo(
    () => waiting.filter((entry) => entry.ownerId === budgetOwnerId),
    [waiting, budgetOwnerId],
  )
  const waitingIds = waitingHere.map((entry) => entry.transaction.id)
  const shownAccounts = useMemo(
    () => withWaitingBalances(accounts, waitingHere),
    [accounts, waitingHere],
  )
  const shownTransactions = useMemo(
    () => withWaitingMovements(transactions, waitingHere),
    [transactions, waitingHere],
  )

  /** Un livret ou des espèces ne passent pas sous zéro : dit avant d'écrire, mouvements en attente compris. */
  function findFloorProblem(balanceUpdates: BalanceUpdate[]) {
    // Relu sur l'appareil : en import, l'affichage a une ligne de retard.
    const waitingNow = outbox.list(userId).filter((entry) => entry.ownerId === budgetOwnerId)
    return floorProblem(withWaitingBalances(latestAccounts.current, waitingNow), balanceUpdates)
  }

  function clearBudgetError() {
    setBudgetError('')
  }

  /** À n'appeler qu'une fois tout enregistré : réessayer ne doit pas compter deux fois. */
  function applyBalanceUpdates(balanceUpdates: BalanceUpdate[]) {
    latestAccounts.current = updateAccountBalancesInList(
      latestAccounts.current,
      balanceUpdates,
    )
    setAccounts((currentAccounts) =>
      updateAccountBalancesInList(currentAccounts, balanceUpdates),
    )
  }

  /** Affiche les montants que la base vient d'enregistrer. */
  function showSavedAmounts(saved: Pick<SavedMovement, 'accounts' | 'debts' | 'goals' | 'funds'>) {
    writes.current += 1
    latestAccounts.current = withAmounts(latestAccounts.current, 'balance', saved.accounts)
    setAccounts((current) => withAmounts(current, 'balance', saved.accounts))
    setDebts((current) => withAmounts(current, 'remainingAmount', saved.debts))
    setSavingGoals((current) => withAmounts(current, 'currentAmount', saved.goals))
    setSinkingFunds((current) => withAmounts(current, 'currentAmount', saved.funds))
  }

  async function saveAccountBalanceUpdates(balanceUpdates: BalanceUpdate[]) {
    const mergedUpdates = mergeBalanceUpdates(balanceUpdates)

    if (mergedUpdates.length === 0) {
      return
    }

    // On repart du solde en base, pas de celui à l'écran : l'autre personne du
    // budget, ou un autre appareil, a pu enregistrer un mouvement entre-temps.
    const freshAccounts = await fetchAccounts(budgetOwnerId)
    latestAccounts.current = freshAccounts
    setAccounts(freshAccounts)

    await Promise.all(
      mergedUpdates.map(async (update) => {
        // Écrit « de X à Y » : si le solde a bougé entre la lecture et l'écriture,
        // rien ne part et on repart du nouveau.
        let known = freshAccounts
        for (let tries = 0; tries < 5; tries += 1) {
          const account = known.find((item) => item.id === update.accountId)
          if (!account) return
          const next = cents(account.balance + update.amount)
          if (await changeAccountBalance(account.id, account.balance, next)) return
          known = await fetchAccounts(budgetOwnerId)
        }
        throw new Error('Le solde change sans arrêt.')
      }),
    )
  }

  async function saveDebtRemainingUpdates(debtUpdates: DebtRemainingUpdate[]) {
    const mergedUpdates = mergeDebtRemainingUpdates(debtUpdates)

    if (mergedUpdates.length === 0) {
      return
    }

    const freshDebts = await fetchDebts(budgetOwnerId)

    const savedDebts = await Promise.all(
      mergedUpdates.map(async (update) => {
        const debtToUpdate = freshDebts.find((debt) => {
          return debt.id === update.debtId
        })

        if (!debtToUpdate) {
          return null
        }

        const nextRemainingAmount = clampAmount(
          cents(debtToUpdate.remainingAmount + update.amount),
          0,
          debtToUpdate.totalAmount,
        )

        return editDebt({
          ...debtToUpdate,
          remainingAmount: nextRemainingAmount,
        })
      }),
    )

    const validSavedDebts = savedDebts.filter((debt): debt is Debt => {
      return Boolean(debt)
    })

    if (validSavedDebts.length === 0) {
      return
    }

    setDebts((currentDebts) =>
      currentDebts.map((debt) => {
        const savedDebt = validSavedDebts.find((item) => item.id === debt.id)

        if (!savedDebt) {
          return debt
        }

        return savedDebt
      }),
    )
  }

  async function saveSavingGoalAmountUpdates(
    goalUpdates: SavingGoalAmountUpdate[],
  ) {
    const mergedUpdates = mergeSavingGoalAmountUpdates(goalUpdates)

    if (mergedUpdates.length === 0) {
      return
    }

    const freshGoals = await fetchSavingGoals(budgetOwnerId)

    const savedGoals = await Promise.all(
      mergedUpdates.map(async (update) => {
        const goalToUpdate = freshGoals.find((goal) => {
          return goal.id === update.goalId
        })

        if (!goalToUpdate) {
          return null
        }

        const nextCurrentAmount = clampAmount(
          cents(goalToUpdate.currentAmount + update.amount),
          0,
          MAX_AMOUNT,
        )

        return editSavingGoal({
          ...goalToUpdate,
          currentAmount: nextCurrentAmount,
        })
      }),
    )

    const validSavedGoals = savedGoals.filter((goal): goal is SavingGoal => {
      return Boolean(goal)
    })

    if (validSavedGoals.length === 0) {
      return
    }

    setSavingGoals((currentGoals) =>
      currentGoals.map((goal) => {
        const savedGoal = validSavedGoals.find((item) => item.id === goal.id)

        if (!savedGoal) {
          return goal
        }

        return savedGoal
      }),
    )
  }

  async function saveSinkingFundAmountUpdates(
    fundUpdates: SinkingFundAmountUpdate[],
  ) {
    const mergedUpdates = mergeSinkingFundAmountUpdates(fundUpdates)

    if (mergedUpdates.length === 0) {
      return
    }

    const freshFunds = await fetchSinkingFunds(budgetOwnerId)

    const savedFunds = await Promise.all(
      mergedUpdates.map(async (update) => {
        const fundToUpdate = freshFunds.find((fund) => {
          return fund.id === update.fundId
        })

        if (!fundToUpdate) {
          return null
        }

        const nextCurrentAmount = clampAmount(
          cents(fundToUpdate.currentAmount + update.amount),
          0,
          MAX_AMOUNT,
        )

        return editSinkingFund({
          ...fundToUpdate,
          currentAmount: nextCurrentAmount,
        })
      }),
    )

    const validSavedFunds = savedFunds.filter((fund): fund is SinkingFund => {
      return Boolean(fund)
    })

    if (validSavedFunds.length === 0) {
      return
    }

    setSinkingFunds((currentFunds) =>
      currentFunds.map((fund) => {
        const savedFund = validSavedFunds.find((item) => item.id === fund.id)

        if (!savedFund) {
          return fund
        }

        return savedFund
      }),
    )
  }

  useEffect(() => {
    let isMounted = true

    // `isIdle` : relecture discrète au retour dans l'appli, sans écran de
    // chargement, abandonnée si la personne a repris la main entre-temps.
    // Rend `true` si le compte a répondu.
    async function loadBudgetData(isIdle?: () => boolean): Promise<boolean> {
      if (!isIdle) {
        setBudgetError('')
        setHasLoadFailed(false)
      }

      if (!user) {
        // Mode démo : un carnet d'exemple complet, chargé en mémoire seulement.
        setAccounts(isDemo ? demoData.accounts : [])
        setTransactions(isDemo ? demoData.transactions : [])
        setMonthlyBudgets(isDemo ? demoData.monthlyBudgets : [])
        setRecurringPayments(isDemo ? demoData.recurringPayments : [])
        setSavingGoals(isDemo ? demoData.savingGoals : [])
        setSinkingFunds(isDemo ? demoData.sinkingFunds : [])
        setDebts([])
        setInvestments([])
        setIsCopy(false)
        setOpenedOwner(DEMO_OWNER)
        return false
      }

      if (!isSpaceReady) {
        // On attend de savoir quel carnet ouvrir (le sien ou un carnet partagé).
        return false
      }

      const show = (lists: BudgetLists, isFromCopy: boolean) => {
        latestAccounts.current = lists.accounts
        setAccounts(lists.accounts)
        setTransactions(lists.transactions)
        setMonthlyBudgets(lists.monthlyBudgets)
        setRecurringPayments(lists.recurringPayments)
        setSavingGoals(lists.savingGoals)
        setSinkingFunds(lists.sinkingFunds)
        setDebts(lists.debts)
        setInvestments(lists.investments)
        setIsCopy(isFromCopy)
        if (!isFromCopy) setLiveOwner(budgetOwnerId)
        setHasLoadFailed(false)
        setOpenedOwner(budgetOwnerId)
      }

      const copy = isIdle ? null : readBudgetCopy(user.id, budgetOwnerId)
      let hasAnswered = false
      if (copy) {
        void wait(isNetworkDown() ? 0 : LOAD_PATIENCE_MS).then(() => {
          if (isMounted && !hasAnswered) show(copy, true)
        })
      }

      try {
        let lists: BudgetLists
        let writesBefore: number
        do {
          writesBefore = writes.current
          lists = await fetchLists(budgetOwnerId)
        } while (isMounted && writes.current !== writesBefore)

        hasAnswered = true
        if (!isMounted || (isIdle && !isIdle())) {
          return true
        }

        show(lists, false)
        return true
      } catch (error) {
        console.error(
          'Erreur lors du chargement des données Supabase :',
          error,
        )

        if (isMounted && !isIdle) {
          if (copy) {
            if (!hasAnswered) show(copy, true)
          } else {
            setHasLoadFailed(true)
            setBudgetError(
              `Impossible de charger les données du carnet. ${saveAdvice(error)}`,
            )
          }
        }
        hasAnswered = true
        return false
      }
    }

    reload.current = () => loadBudgetData(() => true)
    showWaiting()
    void loadBudgetData().then((hasAnswered) => {
      if (hasAnswered && isMounted) void sendWaiting()
    })

    // L'autre personne du budget, ou un autre appareil, a pu l'enrichir.
    const stopListening = user
      ? onReturn((isIdle) => void loadBudgetData(isIdle))
      : undefined

    return () => {
      isMounted = false
      stopListening?.()
    }
  }, [user, isDemo, budgetOwnerId, isSpaceReady, showWaiting, sendWaiting])

  async function addAccount(account: Account): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')
    const problem = typedBalanceProblem(account)
    if (problem) return fail(problem)

    try {
      const createdAccount = await createAccount(budgetOwnerId, account)

      setAccounts((currentAccounts) => [createdAccount, ...currentAccounts])

      return ''
    } catch (error) {
      console.error('Erreur lors de la création du compte Supabase :', error)
      return fail(
        `Impossible de créer ce compte. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateAccount(updatedAccount: Account): Promise<string> {
    setBudgetError('')
    const known = latestAccounts.current.find((account) => account.id === updatedAccount.id)
    const problem = typedBalanceProblem(updatedAccount, known)
    if (problem) return fail(problem)

    try {
      const savedAccount = await editAccount(updatedAccount)

      setAccounts((currentAccounts) =>
        currentAccounts.map((account) => {
          if (account.id !== savedAccount.id) {
            return account
          }

          return savedAccount
        }),
      )

      return ''
    } catch (error) {
      console.error('Erreur lors de la modification du compte Supabase :', error)
      return fail(
        `Impossible de modifier ce compte. ${saveAdvice(error)}`,
      )
    }
  }

  /** Solde corrigé d'après la banque : refusé s'il a changé depuis l'affichage. */
  async function updateAccountBalance(accountId: string, from: number, to: number): Promise<string> {
    setBudgetError('')
    const account = latestAccounts.current.find((item) => item.id === accountId)
    const problem = account ? typedBalanceProblem({ ...account, balance: to }, account) : ''
    if (problem) return fail(problem)

    try {
      if (!(await changeAccountBalance(accountId, from, to))) {
        await reload.current()
        return fail('Le solde de ce compte vient de changer. Vérifiez l’écart, puis réessayez.')
      }

      writes.current += 1
      latestAccounts.current = withAmounts(latestAccounts.current, 'balance', { [accountId]: to })
      setAccounts((current) => withAmounts(current, 'balance', { [accountId]: to }))
      return ''
    } catch (error) {
      console.error('Erreur lors de la modification du solde Supabase :', error)
      return fail(`Impossible de modifier ce solde. ${saveAdvice(error)}`)
    }
  }

  async function setAccountClosed(accountId: string, closing: boolean): Promise<string> {
    setBudgetError('')

    try {
      const saved = await editAccountClosing(accountId, closing ? new Date().toISOString() : null)
      if (!saved) {
        await reload.current()
        return fail('Le solde de ce compte vient de changer : il n’a pas été clôturé.')
      }

      setAccounts((current) => current.map((account) => (account.id === saved.id ? saved : account)))
      return ''
    } catch (error) {
      console.error('Erreur lors de la clôture du compte :', error)
      return fail(`Impossible de ${closing ? 'clôturer' : 'rouvrir'} ce compte. ${saveAdvice(error)}`)
    }
  }

  async function deleteAccount(accountId: string) {
    setBudgetError('')

    try {
      // La base efface les mouvements avec le compte : on lui demande, l'écran
      // peut ignorer ce que l'autre personne vient d'ajouter.
      if (await isAccountUsed(accountId)) {
        await reload.current()
        setBudgetError('Ce compte vient d’être utilisé pour un mouvement ou une charge fixe : il n’a pas été supprimé.')
        return
      }

      await removeAccount(accountId)

      setAccounts((currentAccounts) =>
        currentAccounts.filter((account) => account.id !== accountId),
      )
    } catch (error) {
      console.error('Erreur lors de la suppression du compte Supabase :', error)
      setBudgetError(
        `Impossible de supprimer ce compte. ${saveAdvice(error)}`,
      )
    }
  }

  /**
   * Note le mouvement sur l'appareil, puis l'envoie. Sans réseau il y reste, « à
   * envoyer », et repartira sans être compté deux fois (`movementOutbox.ts`).
   */
  async function addMovement(transaction: Transaction): Promise<string> {
    const problem = findFloorProblem(getTransactionBalanceUpdates(transaction))
    if (problem) return fail(problem)

    settling.current.add(transaction.id)
    try {
      outbox.add(userId, budgetOwnerId, transaction)
      if (!navigator.onLine) return ''

      const sending = sendWaiting()
      const result = await Promise.race([sending, wait(isNetworkDown() ? 0 : SAVE_PATIENCE_MS).then(() => null)])
      const refusal = result?.refused.find(({ entry }) => entry.transaction.id === transaction.id)
      if (refusal) {
        // Le formulaire est encore ouvert avec la saisie : rien à garder de côté.
        outbox.remove(userId, transaction.id)
        return fail(`Impossible de créer cette transaction. ${saveAdvice(refusal.error)}`)
      }
      return ''
    } catch (error) {
      console.error('Erreur lors de l’enregistrement du mouvement :', error)
      return fail(`Impossible de créer cette transaction. ${saveAdvice(error)}`)
    } finally {
      settling.current.delete(transaction.id)
      showWaiting()
    }
  }

  async function addTransaction(transaction: Transaction): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    if (canWait(transaction)) {
      return addMovement({ ...transaction, id: crypto.randomUUID() })
    }

    if (isCopy) {
      return fail(COPY_MESSAGE)
    }

    return createLinkedMovement(transaction, 'Impossible de créer cette transaction.')
  }

  /** Mouvement lié à une dette ou une épargne : son montant lié change avec lui. */
  async function createLinkedMovement(transaction: Transaction, failure: string): Promise<string> {
    let isCreated = false
    const problem = findFloorProblem(getTransactionBalanceUpdates(transaction))
    if (problem) return fail(problem)

    try {
      const saved = await saver.create(budgetOwnerId, transaction)
      if (saved) {
        const { transaction: stored } = saved
        showSavedAmounts(saved)
        if (stored) setTransactions((current) => [stored, ...current.filter((item) => item.id !== stored.id)])
        return ''
      }

      // Base sans la migration 0031 : une écriture après l'autre.
      const createdTransaction = await createTransaction(budgetOwnerId, transaction)
      isCreated = true

      const transactionToStore = hydrateTransactionForBalance(
        createdTransaction,
        transaction,
      )

      const balanceUpdates = getTransactionBalanceUpdates(transactionToStore)
      const debtUpdates = getDebtRemainingUpdatesForTransaction(
        transactionToStore,
        'apply',
      )
      const goalUpdates = getSavingGoalAmountUpdatesForTransaction(
        transactionToStore,
        'apply',
      )
      const fundUpdates = getSinkingFundAmountUpdatesForTransaction(
        transactionToStore,
        'apply',
      )

      await Promise.all([
        saveAccountBalanceUpdates(balanceUpdates),
        saveDebtRemainingUpdates(debtUpdates),
        saveSavingGoalAmountUpdates(goalUpdates),
        saveSinkingFundAmountUpdates(fundUpdates),
      ])

      setTransactions((currentTransactions) => [
        transactionToStore,
        ...currentTransactions,
      ])

      applyBalanceUpdates(balanceUpdates)

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la création de la transaction Supabase :',
        error,
      )
      if (isCreated) {
        // Garder le formulaire ouvert ferait créer le mouvement une 2e fois.
        setBudgetError(PARTIAL_SAVE_MESSAGE)
        return ''
      }
      return fail(`${failure} ${saveAdvice(error)}`)
    }
  }

  async function updateTransaction(updatedTransaction: Transaction): Promise<string> {
    const shown = shownTransactions.find((transaction) => transaction.id === updatedTransaction.id)
    const problem = shown
      ? findFloorProblem([
          ...reverseBalanceUpdates(getTransactionBalanceUpdates(shown)),
          ...getTransactionBalanceUpdates(updatedTransaction),
        ])
      : ''
    if (problem) return fail(problem)

    if (waiting.some((entry) => entry.transaction.id === updatedTransaction.id)) {
      setBudgetError('')
      if (!outbox.replace(userId, updatedTransaction)) return fail(SENDING_MESSAGE)
      showWaiting()
      if (navigator.onLine) void sendWaiting()
      return ''
    }

    if (isCopy) {
      return fail(COPY_MESSAGE)
    }

    const previousTransaction = transactions.find((transaction) => {
      return transaction.id === updatedTransaction.id
    })

    if (!previousTransaction) {
      return ''
    }

    setBudgetError('')

    try {
      const saved = await saver.save(budgetOwnerId, updatedTransaction.id, 'update', updatedTransaction, 3)
      if (saved?.status === 'missing') {
        await reload.current()
        return fail('Ce mouvement vient d’être supprimé, sur un autre appareil ou par l’autre personne.')
      }
      if (saved) {
        const { transaction: stored } = saved
        showSavedAmounts(saved)
        if (stored) setTransactions((current) => current.map((item) => (item.id === stored.id ? stored : item)))
        return ''
      }

      const savedTransaction = await editTransaction(updatedTransaction)

      const transactionToStore = hydrateTransactionForBalance(
        savedTransaction,
        updatedTransaction,
      )

      const previousBalanceUpdates =
        getTransactionBalanceUpdates(previousTransaction)

      const nextBalanceUpdates = getTransactionBalanceUpdates(transactionToStore)

      const balanceUpdates = mergeBalanceUpdates([
        ...reverseBalanceUpdates(previousBalanceUpdates),
        ...nextBalanceUpdates,
      ])

      const debtUpdates = mergeDebtRemainingUpdates([
        ...getDebtRemainingUpdatesForTransaction(
          previousTransaction,
          'reverse',
        ),
        ...getDebtRemainingUpdatesForTransaction(transactionToStore, 'apply'),
      ])

      const goalUpdates = mergeSavingGoalAmountUpdates([
        ...getSavingGoalAmountUpdatesForTransaction(
          previousTransaction,
          'reverse',
        ),
        ...getSavingGoalAmountUpdatesForTransaction(
          transactionToStore,
          'apply',
        ),
      ])

      const fundUpdates = mergeSinkingFundAmountUpdates([
        ...getSinkingFundAmountUpdatesForTransaction(
          previousTransaction,
          'reverse',
        ),
        ...getSinkingFundAmountUpdatesForTransaction(
          transactionToStore,
          'apply',
        ),
      ])

      await Promise.all([
        saveAccountBalanceUpdates(balanceUpdates),
        saveDebtRemainingUpdates(debtUpdates),
        saveSavingGoalAmountUpdates(goalUpdates),
        saveSinkingFundAmountUpdates(fundUpdates),
      ])

      setTransactions((currentTransactions) =>
        currentTransactions.map((transaction) => {
          if (transaction.id !== transactionToStore.id) {
            return transaction
          }

          return transactionToStore
        }),
      )

      applyBalanceUpdates(balanceUpdates)

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la modification de la transaction Supabase :',
        error,
      )
      return fail(
        `Impossible de modifier cette transaction. ${saveAdvice(error)}`,
      )
    }
  }

  async function deleteTransaction(transactionId: string) {
    const shown = shownTransactions.find((transaction) => transaction.id === transactionId)
    const problem = shown ? findFloorProblem(reverseBalanceUpdates(getTransactionBalanceUpdates(shown))) : ''
    if (problem) {
      setBudgetError(problem)
      return
    }

    if (waiting.some((entry) => entry.transaction.id === transactionId)) {
      setBudgetError('')
      if (!outbox.remove(userId, transactionId)) setBudgetError(SENDING_MESSAGE)
      showWaiting()
      return
    }

    if (isCopy) {
      setBudgetError(COPY_MESSAGE)
      return
    }

    const transactionToDelete = transactions.find((transaction) => {
      return transaction.id === transactionId
    })

    if (!transactionToDelete) {
      return
    }

    setBudgetError('')

    try {
      const saved = await saver.save(budgetOwnerId, transactionId, 'delete', null, 3)
      if (saved?.status === 'saved') {
        showSavedAmounts(saved)
        setTransactions((current) => current.filter((item) => item.id !== transactionId))
        return
      }
      if (saved) {
        // Déjà supprimé : ici, sans que la réponse nous parvienne, ou ailleurs.
        setTransactions((current) => current.filter((item) => item.id !== transactionId))
        await reload.current()
        return
      }

      const wasDeleted = await removeTransaction(transactionId)

      if (!wasDeleted) {
        // Déjà supprimée ailleurs, et son montant déjà rendu : on la retire
        // seulement de l'écran, sinon le compte serait recrédité deux fois.
        setTransactions((currentTransactions) =>
          currentTransactions.filter((transaction) => transaction.id !== transactionId),
        )
        const freshAccounts = await fetchAccounts(budgetOwnerId)
        latestAccounts.current = freshAccounts
        setAccounts(freshAccounts)
        return
      }

      const balanceUpdates = reverseBalanceUpdates(
        getTransactionBalanceUpdates(transactionToDelete),
      )

      const debtUpdates = getDebtRemainingUpdatesForTransaction(
        transactionToDelete,
        'reverse',
      )

      const goalUpdates = getSavingGoalAmountUpdatesForTransaction(
        transactionToDelete,
        'reverse',
      )

      const fundUpdates = getSinkingFundAmountUpdatesForTransaction(
        transactionToDelete,
        'reverse',
      )

      await Promise.all([
        saveAccountBalanceUpdates(balanceUpdates),
        saveDebtRemainingUpdates(debtUpdates),
        saveSavingGoalAmountUpdates(goalUpdates),
        saveSinkingFundAmountUpdates(fundUpdates),
      ])

      setTransactions((currentTransactions) =>
        currentTransactions.filter((transaction) => {
          return transaction.id !== transactionId
        }),
      )

      applyBalanceUpdates(balanceUpdates)
    } catch (error) {
      console.error(
        'Erreur lors de la suppression de la transaction Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de supprimer cette transaction. ${saveAdvice(error)}`,
      )
    }
  }

  /** Avant d'écrire à partir de ce qui est affiché, s'assurer que c'est à jour. */
  async function checkIsCurrent(): Promise<string> {
    await sendWaiting()
    if (isCopy) return fail((await reload.current()) ? REFRESHED_MESSAGE : COPY_MESSAGE)
    const isStillWaiting = outbox.list(userId).some((entry) => !entry.isRefused)
    return isStillWaiting ? fail(WAITING_MESSAGE) : ''
  }

  const tools: BudgetActionTools = {
    addMovement,
    transactions: shownTransactions,
    showSavedAmounts,
    reload: () => reload.current(),
    user,
    budgetOwnerId,
    setBudgetError,
    setMonthlyBudgets,
    fail,
    accounts,
    recurringPayments,
    setRecurringPayments,
    setTransactions,
    savingGoals,
    setSavingGoals,
    sinkingFunds,
    setSinkingFunds,
    createLinkedMovement,
    debts,
    setDebts,
    investments,
    setInvestments,
  }

  const value: BudgetContextValue = {
    hasLoadFailed,
    isBudgetLoading: openedOwner !== (user ? budgetOwnerId : DEMO_OWNER),
    budgetError,
    clearBudgetError,
    isCopy,
    waitingIds,
    waitingCount: waiting.length,
    refusedIds: waitingHere
      .filter((entry) => entry.isRefused)
      .map((entry) => entry.transaction.id),

    accounts: shownAccounts,
    transactions: shownTransactions,
    monthlyBudgets,
    recurringPayments,
    savingGoals,
    sinkingFunds,
    debts,
    investments,

    addAccount,
    updateAccount,
    updateAccountBalance,
    deleteAccount,
    setAccountClosed,

    addTransaction,
    updateTransaction,
    deleteTransaction,

    /* eslint-disable react-hooks/refs -- Ces actions lisent les soldes au clic, jamais pendant le rendu. */
    ...createMonthlyBudgetActions(tools),
    ...createRecurringActions(tools),
    ...createGoalActions(tools),
    ...createDebtActions(tools),
    ...createInvestmentActions(tools),
    /* eslint-enable react-hooks/refs */
  }

  // En démo, aucune écriture ne part vers la base : chaque action
  // d'enregistrement ouvre une invitation à créer son compte.
  const exposed: BudgetContextValue = isDemo
    ? (Object.fromEntries(
        // eslint-disable-next-line react-hooks/refs -- Les fonctions sont remplacées, jamais appelées pendant le rendu.
        Object.entries(value).map(([key, entry]) => [
          key,
          typeof entry === 'function' && key !== 'clearBudgetError'
            ? async () => {
                setIsDemoPromptOpen(true)
                return ''
              }
            : entry,
        ]),
      ) as BudgetContextValue)
    : (Object.fromEntries(
        // eslint-disable-next-line react-hooks/refs -- Les fonctions sont enveloppées, jamais appelées pendant le rendu.
        Object.entries(value).map(([key, entry]) => {
          const needsCheck =
            typeof entry === 'function' &&
            ((isCopy && !ALLOWED_ON_COPY.has(key)) ||
              (hasWaiting && REPLACES_BALANCES.has(key)))
          if (!needsCheck) return [key, entry]
          const action = entry as (...args: unknown[]) => unknown
          return [
            key,
            // eslint-disable-next-line react-hooks/refs -- Appelée au clic seulement.
            async (...args: unknown[]) => (await checkIsCurrent()) || action(...args),
          ]
        }),
      ) as BudgetContextValue)

  return (
    <BudgetContext.Provider value={exposed}>
      {children}
      {isDemoPromptOpen && (
        <ConfirmActionModal
          eyebrow="Mode démo"
          title="Enregistrez votre propre carnet"
          description="Dans la démo, rien n'est enregistré. Créez votre compte pour garder vos comptes et vos dépenses : 14 jours offerts, sans carte bancaire."
          confirmLabel="Créer mon compte"
          cancelLabel="Continuer la démo"
          variant="warning"
          icon={<UserPlus className="h-5 w-5" />}
          onCancel={() => setIsDemoPromptOpen(false)}
          onConfirm={() => {
            setIsDemoPromptOpen(false)
            exitDemo()
          }}
        />
      )}
    </BudgetContext.Provider>
  )
}
