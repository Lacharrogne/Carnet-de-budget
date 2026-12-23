import { cents } from '../lib/amounts'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  createAccount,
  editAccount,
  changeAccountBalance,
  editAccountBalance,
  fetchAccounts,
  editAccountClosing,
  isAccountUsed,
  removeAccount,
} from '../services/accountsSupabaseService'
import {
  createDebt,
  editDebt,
  fetchDebts,
  removeDebt,
} from '../services/debtsSupabaseService'
import {
  createSavingGoal,
  createSinkingFund,
  editSavingGoal,
  editSinkingFund,
  fetchSavingGoals,
  fetchSinkingFunds,
  removeSavingGoal,
  removeSinkingFund,
} from '../services/goalsSupabaseService'
import {
  createInvestment,
  editInvestment,
  fetchInvestments,
  removeInvestment,
} from '../services/investmentsSupabaseService'
import {
  fetchMonthlyBudgets,
  removeMonthlyBudgetsForMonth,
  saveMonthlyBudget,
} from '../services/monthlyBudgetsSupabaseService'
import {
  createRecurringPayment,
  editRecurringPayment,
  fetchRecurringPayments,
  removeRecurringPayment,
} from '../services/recurringPaymentsSupabaseService'
import {
  createTransaction,
  editTransaction,
  fetchTransactions,
  removeTransaction,
} from '../services/transactionsSupabaseService'
import type {
  Account,
  BudgetCategoryId,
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
import { isClosed } from '../lib/closedAccounts'
import { useAuth } from './useAuth'
import { useBudgetSpace } from './useBudgetSpace'
import { useDemoMode } from './DemoModeContext'
import * as demoData from '../data/budgetDemoData'
import { keepBudgetCopy, readBudgetCopy, type BudgetLists } from '../lib/budgetCopy'
import { isNetworkDown } from '../lib/networkState'
import { onReturn } from '../lib/onReturn'
import {
  canWait,
  createMovementOutbox,
  withWaitingBalances,
  type OutboxEntry,
} from '../lib/movementOutbox'
import { saveAdvice } from '../lib/saveAdvice'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import { Sparkles } from 'lucide-react'
import {
  type BalanceUpdate,
  type DebtRemainingUpdate,
  type SavingGoalAmountUpdate,
  type SinkingFundAmountUpdate,
  getTodayDate,
  createTransactionId,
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
  upsertMonthlyBudgetInList,
} from '../lib/transactionEffects'

const PARTIAL_SAVE_MESSAGE =
  'Le mouvement est enregistré, mais un solde ou un montant lié n’a pas pu être mis à jour. Rechargez la page et vérifiez les soldes.'

const COPY_MESSAGE =
  'Vous voyez une copie de votre carnet : cette modification demande du réseau. Réessayez une fois la connexion revenue.'
const REFRESHED_MESSAGE =
  'Votre carnet vient d’être remis à jour. Vérifiez les montants, puis réessayez.'
const WAITING_MESSAGE =
  'Des mouvements attendent encore d’être envoyés. Réessayez une fois le réseau revenu.'
const SENDING_MESSAGE =
  'Ce mouvement est en cours d’envoi. Modifiez-le une fois le réseau revenu.'

/** Utilisables sur une copie : le reste repartirait de montants périmés. */
const ALLOWED_ON_COPY = new Set(['addTransaction', 'updateTransaction', 'deleteTransaction', 'clearBudgetError'])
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

const outbox = createMovementOutbox({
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
          goalToUpdate.targetAmount,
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
          fundToUpdate.targetAmount,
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

  async function updateAccountBalance(accountId: string, balance: number) {
    setBudgetError('')

    try {
      const savedAccount = await editAccountBalance(accountId, balance)

      setAccounts((currentAccounts) =>
        currentAccounts.map((account) => {
          if (account.id !== savedAccount.id) {
            return account
          }

          return savedAccount
        }),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la modification du solde Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de modifier ce solde. ${saveAdvice(error)}`,
      )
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

    let isCreated = false

    try {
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
      return fail(
        `Impossible de créer cette transaction. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateTransaction(updatedTransaction: Transaction): Promise<string> {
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

  async function addMonthlyBudget(budget: MonthlyBudget): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    try {
      const savedBudget = await saveMonthlyBudget(
        budgetOwnerId,
        budget.category,
        budget.limit,
        budget.month,
      )

      setMonthlyBudgets((currentBudgets) =>
        upsertMonthlyBudgetInList(currentBudgets, savedBudget),
      )

      return ''
    } catch (error) {
      console.error('Erreur lors de la création du budget Supabase :', error)
      return fail(
        `Impossible de créer ce budget. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateMonthlyBudgetLimit(
    categoryId: BudgetCategoryId,
    limit: number,
    monthKey?: string,
  ): Promise<string> {
    if (!user || !monthKey) {
      setMonthlyBudgets((currentBudgets) =>
        currentBudgets.map((budget) => {
          const isSameCategory = budget.category === categoryId
          const isSameMonth = monthKey ? budget.month === monthKey : true

          if (!isSameCategory || !isSameMonth) {
            return budget
          }

          return {
            ...budget,
            limit,
          }
        }),
      )

      return ''
    }

    setBudgetError('')

    try {
      const savedBudget = await saveMonthlyBudget(
        budgetOwnerId,
        categoryId,
        limit,
        monthKey,
      )

      setMonthlyBudgets((currentBudgets) =>
        upsertMonthlyBudgetInList(currentBudgets, savedBudget),
      )

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la modification du budget Supabase :',
        error,
      )
      return fail(
        `Impossible de modifier ce budget. ${saveAdvice(error)}`,
      )
    }
  }

  /** Efface les budgets d'un seul mois : les autres mois ne bougent pas. */
  async function clearMonthlyBudgets(monthKey: string): Promise<string> {
    setBudgetError('')

    try {
      if (user) await removeMonthlyBudgetsForMonth(budgetOwnerId, monthKey)
      setMonthlyBudgets((current) => current.filter((budget) => budget.month !== monthKey))
      return ''
    } catch (error) {
      console.error('Erreur lors de la suppression des budgets du mois :', error)
      return fail(`Impossible de supprimer les budgets de ce mois. ${saveAdvice(error)}`)
    }
  }

  async function addRecurringPayment(payment: RecurringPayment): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    try {
      const createdPayment = await createRecurringPayment(budgetOwnerId, payment)

      setRecurringPayments((currentPayments) => [
        createdPayment,
        ...currentPayments,
      ])

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la création du paiement récurrent Supabase :',
        error,
      )
      return fail(
        `Impossible de créer ce paiement récurrent. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateRecurringPayment(updatedPayment: RecurringPayment): Promise<string> {
    setBudgetError('')

    try {
      const savedPayment = await editRecurringPayment(updatedPayment)

      setRecurringPayments((currentPayments) =>
        currentPayments.map((payment) => {
          if (payment.id !== savedPayment.id) {
            return payment
          }

          return savedPayment
        }),
      )

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la modification du paiement récurrent Supabase :',
        error,
      )
      return fail(
        `Impossible de modifier ce paiement récurrent. ${saveAdvice(error)}`,
      )
    }
  }

  async function toggleRecurringPayment(paymentId: string) {
    const paymentToToggle = recurringPayments.find((payment) => {
      return payment.id === paymentId
    })

    if (!paymentToToggle) {
      return
    }

    setBudgetError('')

    const itsAccount = accounts.find((account) => account.id === paymentToToggle.accountId)
    if (!paymentToToggle.isActive && itsAccount && isClosed(itsAccount)) {
      setBudgetError(`Le compte « ${itsAccount.name} » est clôturé. Modifiez d’abord le compte de « ${paymentToToggle.title} ».`)
      return
    }

    try {
      const savedPayment = await editRecurringPayment({
        ...paymentToToggle,
        isActive: !paymentToToggle.isActive,
      })

      setRecurringPayments((currentPayments) =>
        currentPayments.map((payment) => {
          if (payment.id !== savedPayment.id) {
            return payment
          }

          return savedPayment
        }),
      )
    } catch (error) {
      console.error(
        'Erreur lors de l’activation du paiement récurrent Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de changer l’état de ce paiement. ${saveAdvice(error)}`,
      )
    }
  }

  async function deleteRecurringPayment(paymentId: string) {
    setBudgetError('')

    try {
      await removeRecurringPayment(paymentId)

      setRecurringPayments((currentPayments) =>
        currentPayments.filter((payment) => payment.id !== paymentId),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la suppression du paiement récurrent Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de supprimer ce paiement récurrent. ${saveAdvice(error)}`,
      )
    }
  }

  async function addSavingGoal(goal: SavingGoal): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    try {
      const createdGoal = await createSavingGoal(budgetOwnerId, goal)

      setSavingGoals((currentGoals) => [createdGoal, ...currentGoals])

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la création de l’objectif Supabase :',
        error,
      )
      return fail(
        `Impossible de créer cet objectif. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateSavingGoal(updatedGoal: SavingGoal): Promise<string> {
    setBudgetError('')

    try {
      const savedGoal = await editSavingGoal(updatedGoal)

      setSavingGoals((currentGoals) =>
        currentGoals.map((goal) => {
          if (goal.id !== savedGoal.id) {
            return goal
          }

          return savedGoal
        }),
      )

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la modification de l’objectif Supabase :',
        error,
      )
      return fail(
        `Impossible de modifier cet objectif. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateSavingGoalAmount(goalId: string, amount: number) {
    const goalToUpdate = savingGoals.find((goal) => goal.id === goalId)

    if (!goalToUpdate) {
      return
    }

    const nextAmount = Math.min(
      Math.max(cents(goalToUpdate.currentAmount + amount), 0),
      goalToUpdate.targetAmount,
    )

    setBudgetError('')

    try {
      const savedGoal = await editSavingGoal({
        ...goalToUpdate,
        currentAmount: nextAmount,
      })

      setSavingGoals((currentGoals) =>
        currentGoals.map((goal) => {
          if (goal.id !== savedGoal.id) {
            return goal
          }

          return savedGoal
        }),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la mise à jour de l’objectif Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de mettre à jour cet objectif. ${saveAdvice(error)}`,
      )
    }
  }

  async function saveMoneyToGoalFromAccount(
    goalId: string,
    accountId: string,
    amount: number,
  ): Promise<string> {
    if (!user) {
      return ''
    }

    const goalToUpdate = savingGoals.find((goal) => goal.id === goalId)

    if (!goalToUpdate) {
      return fail('Impossible de trouver cet objectif.')
    }

    const accountToUpdate = accounts.find((account) => account.id === accountId)

    if (!accountToUpdate) {
      return fail('Choisissez un compte valide pour cette mise de côté.')
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return fail('Le montant mis de côté doit être supérieur à 0 €.')
    }

    if (goalToUpdate.currentAmount >= goalToUpdate.targetAmount) {
      return fail('Cet objectif est déjà atteint.')
    }

    const amountToSave = Math.min(
      amount,
      goalToUpdate.targetAmount - goalToUpdate.currentAmount,
    )

    const savingTransaction: Transaction = {
      id: createTransactionId(),
      title: `Mise de côté ${goalToUpdate.title}`,
      amount: amountToSave,
      type: 'expense',
      category: 'savings',
      accountId,
      date: getTodayDate(),
      note: `Mise de côté liée à l’objectif "${goalToUpdate.title}".`,
      isRecurring: false,
      linkedSavingGoalId: goalToUpdate.id,
    }

    setBudgetError('')

    let isCreated = false

    try {
      const createdTransaction = await createTransaction(
        budgetOwnerId,
        savingTransaction,
      )
      isCreated = true

      const transactionToStore = hydrateTransactionForBalance(
        createdTransaction,
        savingTransaction,
      )

      const balanceUpdates = getTransactionBalanceUpdates(transactionToStore)

      await Promise.all([
        saveSavingGoalAmountUpdates([{ goalId: goalToUpdate.id, amount: amountToSave }]),
        saveAccountBalanceUpdates(balanceUpdates),
      ])

      setTransactions((currentTransactions) => [
        transactionToStore,
        ...currentTransactions,
      ])

      applyBalanceUpdates(balanceUpdates)

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la mise de côté vers l’objectif Supabase :',
        error,
      )
      if (isCreated) {
        // Garder le formulaire ouvert ferait créer le mouvement une 2e fois.
        setBudgetError(PARTIAL_SAVE_MESSAGE)
        return ''
      }
      return fail(
        `Impossible d’enregistrer cette mise de côté. ${saveAdvice(error)}`,
      )
    }
  }

  async function deleteSavingGoal(goalId: string) {
    setBudgetError('')

    try {
      await removeSavingGoal(goalId)

      setSavingGoals((currentGoals) =>
        currentGoals.filter((goal) => goal.id !== goalId),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la suppression de l’objectif Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de supprimer cet objectif. ${saveAdvice(error)}`,
      )
    }
  }

  async function addSinkingFund(fund: SinkingFund): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    try {
      const createdFund = await createSinkingFund(budgetOwnerId, fund)

      setSinkingFunds((currentFunds) => [createdFund, ...currentFunds])

      return ''
    } catch (error) {
      console.error('Erreur lors de la création du fonds Supabase :', error)
      return fail(
        `Impossible de créer ce fonds. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateSinkingFund(updatedFund: SinkingFund): Promise<string> {
    setBudgetError('')

    try {
      const savedFund = await editSinkingFund(updatedFund)

      setSinkingFunds((currentFunds) =>
        currentFunds.map((fund) => {
          if (fund.id !== savedFund.id) {
            return fund
          }

          return savedFund
        }),
      )

      return ''
    } catch (error) {
      console.error('Erreur lors de la modification du fonds Supabase :', error)
      return fail(
        `Impossible de modifier ce fonds. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateSinkingFundAmount(fundId: string, amount: number) {
    const fundToUpdate = sinkingFunds.find((fund) => fund.id === fundId)

    if (!fundToUpdate) {
      return
    }

    const nextAmount = Math.min(
      Math.max(cents(fundToUpdate.currentAmount + amount), 0),
      fundToUpdate.targetAmount,
    )

    setBudgetError('')

    try {
      const savedFund = await editSinkingFund({
        ...fundToUpdate,
        currentAmount: nextAmount,
      })

      setSinkingFunds((currentFunds) =>
        currentFunds.map((fund) => {
          if (fund.id !== savedFund.id) {
            return fund
          }

          return savedFund
        }),
      )
    } catch (error) {
      console.error('Erreur lors de la mise à jour du fonds Supabase :', error)
      setBudgetError(
        `Impossible de mettre à jour ce fonds. ${saveAdvice(error)}`,
      )
    }
  }

  async function saveMoneyToSinkingFundFromAccount(
    fundId: string,
    accountId: string,
    amount: number,
  ): Promise<string> {
    if (!user) {
      return ''
    }

    const fundToUpdate = sinkingFunds.find((fund) => fund.id === fundId)

    if (!fundToUpdate) {
      return fail('Impossible de trouver ce fonds.')
    }

    const accountToUpdate = accounts.find((account) => account.id === accountId)

    if (!accountToUpdate) {
      return fail('Choisissez un compte valide pour cette mise de côté.')
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return fail('Le montant mis de côté doit être supérieur à 0 €.')
    }

    if (fundToUpdate.currentAmount >= fundToUpdate.targetAmount) {
      return fail('Ce fonds est déjà complet.')
    }

    const amountToSave = Math.min(
      amount,
      fundToUpdate.targetAmount - fundToUpdate.currentAmount,
    )

    const savingTransaction: Transaction = {
      id: createTransactionId(),
      title: `Mise de côté ${fundToUpdate.title}`,
      amount: amountToSave,
      type: 'expense',
      category: 'savings',
      accountId,
      date: getTodayDate(),
      note: `Mise de côté liée au fonds "${fundToUpdate.title}".`,
      isRecurring: false,
      linkedSinkingFundId: fundToUpdate.id,
    }

    setBudgetError('')

    let isCreated = false

    try {
      const createdTransaction = await createTransaction(
        budgetOwnerId,
        savingTransaction,
      )
      isCreated = true

      const transactionToStore = hydrateTransactionForBalance(
        createdTransaction,
        savingTransaction,
      )

      const balanceUpdates = getTransactionBalanceUpdates(transactionToStore)

      await Promise.all([
        saveSinkingFundAmountUpdates([{ fundId: fundToUpdate.id, amount: amountToSave }]),
        saveAccountBalanceUpdates(balanceUpdates),
      ])

      setTransactions((currentTransactions) => [
        transactionToStore,
        ...currentTransactions,
      ])

      applyBalanceUpdates(balanceUpdates)

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la mise de côté vers le fonds Supabase :',
        error,
      )
      if (isCreated) {
        // Garder le formulaire ouvert ferait créer le mouvement une 2e fois.
        setBudgetError(PARTIAL_SAVE_MESSAGE)
        return ''
      }
      return fail(
        `Impossible d’enregistrer cette mise de côté. ${saveAdvice(error)}`,
      )
    }
  }

  async function deleteSinkingFund(fundId: string) {
    setBudgetError('')

    try {
      await removeSinkingFund(fundId)

      setSinkingFunds((currentFunds) =>
        currentFunds.filter((fund) => fund.id !== fundId),
      )
    } catch (error) {
      console.error('Erreur lors de la suppression du fonds Supabase :', error)
      setBudgetError(
        `Impossible de supprimer ce fonds. ${saveAdvice(error)}`,
      )
    }
  }

  async function addDebt(debt: Debt): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    try {
      const createdDebt = await createDebt(budgetOwnerId, debt)

      setDebts((currentDebts) => [createdDebt, ...currentDebts])

      return ''
    } catch (error) {
      console.error('Erreur lors de la création de la dette Supabase :', error)
      return fail(
        `Impossible de créer cette dette. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateDebt(updatedDebt: Debt): Promise<string> {
    setBudgetError('')

    try {
      const savedDebt = await editDebt(updatedDebt)

      setDebts((currentDebts) =>
        currentDebts.map((debt) => {
          if (debt.id !== savedDebt.id) {
            return debt
          }

          return savedDebt
        }),
      )

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la modification de la dette Supabase :',
        error,
      )
      return fail(
        `Impossible de modifier cette dette. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateDebtRemainingAmount(debtId: string, amount: number) {
    const debtToUpdate = debts.find((debt) => debt.id === debtId)

    if (!debtToUpdate) {
      return
    }

    const nextRemainingAmount = Math.min(
      Math.max(cents(debtToUpdate.remainingAmount + amount), 0),
      debtToUpdate.totalAmount,
    )

    setBudgetError('')

    try {
      const savedDebt = await editDebt({
        ...debtToUpdate,
        remainingAmount: nextRemainingAmount,
      })

      setDebts((currentDebts) =>
        currentDebts.map((debt) => {
          if (debt.id !== savedDebt.id) {
            return debt
          }

          return savedDebt
        }),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la mise à jour de la dette Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de mettre à jour cette dette. ${saveAdvice(error)}`,
      )
    }
  }

  async function repayDebtFromAccount(
    debtId: string,
    accountId: string,
    amount: number,
  ): Promise<string> {
    if (!user) {
      return ''
    }

    const debtToUpdate = debts.find((debt) => debt.id === debtId)

    if (!debtToUpdate) {
      return fail('Impossible de trouver cette dette.')
    }

    const accountToUpdate = accounts.find((account) => account.id === accountId)

    if (!accountToUpdate) {
      return fail('Choisissez un compte valide pour ce remboursement.')
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return fail('Le montant du remboursement doit être supérieur à 0 €.')
    }

    if (debtToUpdate.remainingAmount <= 0) {
      return fail('Cette dette est déjà remboursée.')
    }

    const repaymentAmount = Math.min(amount, debtToUpdate.remainingAmount)
    const repaymentTransaction: Transaction = {
      id: createTransactionId(),
      title: `Remboursement ${debtToUpdate.title}`,
      amount: repaymentAmount,
      type: 'expense',
      category: 'debt',
      accountId,
      date: getTodayDate(),
      note: `Remboursement lié à la dette "${debtToUpdate.title}".`,
      isRecurring: false,
      linkedDebtId: debtToUpdate.id,
    }

    setBudgetError('')

    let isCreated = false

    try {
      const createdTransaction = await createTransaction(
        budgetOwnerId,
        repaymentTransaction,
      )
      isCreated = true

      const transactionToStore = hydrateTransactionForBalance(
        createdTransaction,
        repaymentTransaction,
      )

      const balanceUpdates = getTransactionBalanceUpdates(transactionToStore)

      await Promise.all([
        saveDebtRemainingUpdates([{ debtId: debtToUpdate.id, amount: -repaymentAmount }]),
        saveAccountBalanceUpdates(balanceUpdates),
      ])

      setTransactions((currentTransactions) => [
        transactionToStore,
        ...currentTransactions,
      ])

      applyBalanceUpdates(balanceUpdates)

      return ''
    } catch (error) {
      console.error(
        'Erreur lors du remboursement de la dette Supabase :',
        error,
      )
      if (isCreated) {
        // Garder le formulaire ouvert ferait créer le mouvement une 2e fois.
        setBudgetError(PARTIAL_SAVE_MESSAGE)
        return ''
      }
      return fail(
        `Impossible d’enregistrer ce remboursement. ${saveAdvice(error)}`,
      )
    }
  }

  async function deleteDebt(debtId: string) {
    setBudgetError('')

    try {
      await removeDebt(debtId)

      setDebts((currentDebts) =>
        currentDebts.filter((debt) => debt.id !== debtId),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la suppression de la dette Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de supprimer cette dette. ${saveAdvice(error)}`,
      )
    }
  }

  async function addInvestment(investment: Investment): Promise<string> {
    if (!user) {
      return ''
    }

    setBudgetError('')

    try {
      const createdInvestment = await createInvestment(budgetOwnerId, investment)

      setInvestments((currentInvestments) => [
        createdInvestment,
        ...currentInvestments,
      ])

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la création de l’investissement Supabase :',
        error,
      )
      return fail(
        `Impossible de créer cet investissement. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateInvestment(updatedInvestment: Investment): Promise<string> {
    setBudgetError('')

    try {
      const savedInvestment = await editInvestment(updatedInvestment)

      setInvestments((currentInvestments) =>
        currentInvestments.map((investment) => {
          if (investment.id !== savedInvestment.id) {
            return investment
          }

          return savedInvestment
        }),
      )

      return ''
    } catch (error) {
      console.error(
        'Erreur lors de la modification de l’investissement Supabase :',
        error,
      )
      return fail(
        `Impossible de modifier cet investissement. ${saveAdvice(error)}`,
      )
    }
  }

  async function updateInvestmentCurrentValue(
    investmentId: string,
    currentValue: number,
  ) {
    const investmentToUpdate = investments.find((investment) => {
      return investment.id === investmentId
    })

    if (!investmentToUpdate) {
      return
    }

    setBudgetError('')

    try {
      const savedInvestment = await editInvestment({
        ...investmentToUpdate,
        currentValue,
      })

      setInvestments((currentInvestments) =>
        currentInvestments.map((investment) => {
          if (investment.id !== savedInvestment.id) {
            return investment
          }

          return savedInvestment
        }),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la mise à jour de l’investissement Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de mettre à jour cet investissement. ${saveAdvice(error)}`,
      )
    }
  }

  async function deleteInvestment(investmentId: string) {
    setBudgetError('')

    try {
      await removeInvestment(investmentId)

      setInvestments((currentInvestments) =>
        currentInvestments.filter((investment) => {
          return investment.id !== investmentId
        }),
      )
    } catch (error) {
      console.error(
        'Erreur lors de la suppression de l’investissement Supabase :',
        error,
      )
      setBudgetError(
        `Impossible de supprimer cet investissement. ${saveAdvice(error)}`,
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

  const waitingHere = useMemo(
    () => waiting.filter((entry) => entry.ownerId === budgetOwnerId),
    [waiting, budgetOwnerId],
  )
  const waitingIds = waitingHere.map((entry) => entry.transaction.id)
  const shownAccounts = useMemo(
    () => withWaitingBalances(accounts, waitingHere),
    [accounts, waitingHere],
  )
  const shownTransactions = useMemo(() => {
    if (waitingHere.length === 0) return transactions
    const ids = new Set(waitingHere.map((entry) => entry.transaction.id))
    return [
      ...waitingHere.map((entry) => entry.transaction).reverse(),
      ...transactions.filter((transaction) => !ids.has(transaction.id)),
    ]
  }, [transactions, waitingHere])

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

    addMonthlyBudget,
    updateMonthlyBudgetLimit,
    clearMonthlyBudgets,

    addRecurringPayment,
    updateRecurringPayment,
    toggleRecurringPayment,
    deleteRecurringPayment,

    addSavingGoal,
    updateSavingGoal,
    updateSavingGoalAmount,
    saveMoneyToGoalFromAccount,
    deleteSavingGoal,

    addSinkingFund,
    updateSinkingFund,
    updateSinkingFundAmount,
    saveMoneyToSinkingFundFromAccount,
    deleteSinkingFund,

    addDebt,
    updateDebt,
    updateDebtRemainingAmount,
    repayDebtFromAccount,
    deleteDebt,

    addInvestment,
    updateInvestment,
    updateInvestmentCurrentValue,
    deleteInvestment,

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
          icon={<Sparkles className="h-5 w-5" />}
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
