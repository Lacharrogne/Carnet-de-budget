import type { SavingGoal, SinkingFund, Transaction } from '../../types/budget'
import {
  createSavingGoal,
  createSinkingFund,
  editSavingGoal,
  editSinkingFund,
} from '../../services/goalsSupabaseService'
import { sendRelease } from '../../services/transactionsSupabaseService'
import { buildRelease, getSavingSources, totalOf, type ReleaseChoice, type SavingKind } from '../../lib/savings'
import { saveAdvice } from '../../lib/saveAdvice'
import { cents } from '../../lib/amounts'
import {
  createTransactionId,
  getTodayDate,
} from '../../lib/transactionEffects'
import type { BudgetActionTools } from './budgetActionTools'

const CHANGED_MESSAGE =
  'Le montant de cette épargne vient de changer. Vérifiez-le, puis réessayez.'

/** Objectifs d’épargne et enveloppes de prévision. Recréées à chaque rendu : elles lisent l'état affiché. */
export function createGoalActions({
  user,
  budgetOwnerId,
  setBudgetError,
  accounts,
  transactions,
  savingGoals,
  setSavingGoals,
  sinkingFunds,
  setSinkingFunds,
  fail,
  createLinkedMovement,
  setTransactions,
  showSavedAmounts,
  reload,
}: BudgetActionTools) {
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
      return fail('Le montant mis de côté doit être supérieur à 0.')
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

    return createLinkedMovement(savingTransaction, 'Impossible d’enregistrer cette mise de côté.')
  }

  /**
   * Rend l'argent d'un objectif ou d'un fonds, puis le supprime si demandé.
   * `amount` : somme annoncée dans la fenêtre. Si elle n'est plus la bonne, rien n'est écrit.
   */
  async function releaseSavings(
    kind: SavingKind,
    id: string,
    { amount, choice, isDeleted }: { amount: number; choice: ReleaseChoice; isDeleted: boolean },
  ): Promise<string> {
    if (!user) {
      return ''
    }

    const item = (kind === 'goal' ? savingGoals : sinkingFunds).find((entry) => entry.id === id)
    if (!item) return fail('Impossible de trouver cette épargne.')

    setBudgetError('')
    const sources = getSavingSources(item, transactions)
    if (totalOf(sources) !== amount) return fail(CHANGED_MESSAGE)

    const moves = buildRelease({ kind, item, sources, choice, date: getTodayDate(), newId: () => crypto.randomUUID() })

    try {
      const result = await sendRelease(budgetOwnerId, { kind, id, amount, moves, isDeleted })

      if (result.status !== 'saved') {
        await reload()
        return result.status === 'changed' ? fail(CHANGED_MESSAGE) : ''
      }

      const remaining = { [id]: result.current }
      showSavedAmounts({
        accounts: result.accounts,
        debts: {},
        goals: kind === 'goal' ? remaining : {},
        funds: kind === 'fund' ? remaining : {},
      })
      setTransactions((current) => {
        const next = [...[...result.transactions].reverse(), ...current]
        if (!isDeleted) return next
        return next.map((transaction) =>
          transaction.linkedSavingGoalId === id || transaction.linkedSinkingFundId === id
            ? { ...transaction, linkedSavingGoalId: undefined, linkedSinkingFundId: undefined, savingRef: id }
            : transaction,
        )
      })
      if (isDeleted) {
        setSavingGoals((current) => current.filter((goal) => goal.id !== id))
        setSinkingFunds((current) => current.filter((fund) => fund.id !== id))
      }

      return ''
    } catch (error) {
      console.error('Erreur lors du retour d’épargne Supabase :', error)
      return fail(
        `Impossible de ${isDeleted ? 'supprimer cette épargne' : 'reprendre cet argent'}. ${saveAdvice(error)}`,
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
        `Impossible de créer cette dépense à prévoir. ${saveAdvice(error)}`,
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
        `Impossible de modifier cette dépense à prévoir. ${saveAdvice(error)}`,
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
        `Impossible de mettre à jour cette dépense à prévoir. ${saveAdvice(error)}`,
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
      return fail('Impossible de trouver cette dépense à prévoir.')
    }

    const accountToUpdate = accounts.find((account) => account.id === accountId)

    if (!accountToUpdate) {
      return fail('Choisissez un compte valide pour cette mise de côté.')
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return fail('Le montant mis de côté doit être supérieur à 0.')
    }

    if (fundToUpdate.currentAmount >= fundToUpdate.targetAmount) {
      return fail('La somme est déjà réunie.')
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
      note: `Mise de côté liée à la dépense à prévoir "${fundToUpdate.title}".`,
      isRecurring: false,
      linkedSinkingFundId: fundToUpdate.id,
    }

    setBudgetError('')

    return createLinkedMovement(savingTransaction, 'Impossible d’enregistrer cette mise de côté.')
  }

  return {
    addSavingGoal,
    updateSavingGoal,
    updateSavingGoalAmount,
    saveMoneyToGoalFromAccount,
    releaseSavings,
    addSinkingFund,
    updateSinkingFund,
    updateSinkingFundAmount,
    saveMoneyToSinkingFundFromAccount,
  }
}
