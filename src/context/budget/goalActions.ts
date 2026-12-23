import type { SavingGoal, SinkingFund, Transaction } from '../../types/budget'
import {
  createSavingGoal,
  createSinkingFund,
  editSavingGoal,
  editSinkingFund,
  removeSavingGoal,
  removeSinkingFund,
} from '../../services/goalsSupabaseService'
import { saveAdvice } from '../../lib/saveAdvice'
import { cents } from '../../lib/amounts'
import {
  createTransactionId,
  getTodayDate,
  getTransactionBalanceUpdates,
  hydrateTransactionForBalance,
} from '../../lib/transactionEffects'
import { createTransaction } from '../../services/transactionsSupabaseService'
import { PARTIAL_SAVE_MESSAGE } from './budgetMessages'
import type { BudgetActionTools } from './budgetActionTools'

/** Objectifs d’épargne et enveloppes de prévision. Recréées à chaque rendu : elles lisent l'état affiché. */
export function createGoalActions({
  user,
  budgetOwnerId,
  setBudgetError,
  accounts,
  setTransactions,
  savingGoals,
  setSavingGoals,
  sinkingFunds,
  setSinkingFunds,
  fail,
  applyBalanceUpdates,
  saveAccountBalanceUpdates,
  saveSavingGoalAmountUpdates,
  saveSinkingFundAmountUpdates,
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

  return {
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
  }
}
