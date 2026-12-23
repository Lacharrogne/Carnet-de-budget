import type { Debt } from '../../types/debt'
import {
  createDebt,
  editDebt,
  removeDebt,
} from '../../services/debtsSupabaseService'
import { saveAdvice } from '../../lib/saveAdvice'
import { cents } from '../../lib/amounts'
import type { Transaction } from '../../types/budget'
import {
  createTransactionId,
  getTodayDate,
  getTransactionBalanceUpdates,
  hydrateTransactionForBalance,
} from '../../lib/transactionEffects'
import { createTransaction } from '../../services/transactionsSupabaseService'
import { PARTIAL_SAVE_MESSAGE } from './budgetMessages'
import type { BudgetActionTools } from './budgetActionTools'

/** Dettes et remboursements. Recréées à chaque rendu : elles lisent l'état affiché. */
export function createDebtActions({
  user,
  budgetOwnerId,
  setBudgetError,
  accounts,
  setTransactions,
  debts,
  setDebts,
  fail,
  applyBalanceUpdates,
  saveAccountBalanceUpdates,
  saveDebtRemainingUpdates,
}: BudgetActionTools) {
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

  return {
    addDebt,
    updateDebt,
    updateDebtRemainingAmount,
    repayDebtFromAccount,
    deleteDebt,
  }
}
