import { cents } from './amounts'
import type { Account, MonthlyBudget, Transaction } from '../types/budget'
import { localDateKey } from './dateKey'

export type BalanceUpdate = {
  accountId: string
  amount: number
}

export type DebtRemainingUpdate = {
  debtId: string
  amount: number
}

export type SavingGoalAmountUpdate = {
  goalId: string
  amount: number
}

export type SinkingFundAmountUpdate = {
  fundId: string
  amount: number
}

export function getTodayDate() {
  return localDateKey()
}

export function createTransactionId() {
  return `transaction-${Date.now()}`
}

export function clampAmount(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function hydrateTransactionForBalance(
  transaction: Transaction,
  fallbackTransaction: Transaction,
) {
  return {
    ...transaction,
    toAccountId: transaction.toAccountId ?? fallbackTransaction.toAccountId,
    linkedDebtId: transaction.linkedDebtId ?? fallbackTransaction.linkedDebtId,
    linkedSavingGoalId:
      transaction.linkedSavingGoalId ?? fallbackTransaction.linkedSavingGoalId,
    linkedSinkingFundId:
      transaction.linkedSinkingFundId ??
      fallbackTransaction.linkedSinkingFundId,
  }
}

export function mergeBalanceUpdates(balanceUpdates: BalanceUpdate[]) {
  const updatesByAccount = new Map<string, number>()

  balanceUpdates.forEach((update) => {
    const previousAmount = updatesByAccount.get(update.accountId) ?? 0
    updatesByAccount.set(update.accountId, cents(previousAmount + update.amount))
  })

  return Array.from(updatesByAccount.entries())
    .map(([accountId, amount]) => ({
      accountId,
      amount,
    }))
    .filter((update) => update.amount !== 0)
}

export function reverseBalanceUpdates(balanceUpdates: BalanceUpdate[]) {
  return balanceUpdates.map((update) => ({
    accountId: update.accountId,
    amount: -update.amount,
  }))
}

export function getTransactionBalanceUpdates(transaction: Transaction): BalanceUpdate[] {
  if (transaction.amount <= 0) {
    return []
  }

  if (transaction.type === 'income') {
    return [
      {
        accountId: transaction.accountId,
        amount: transaction.amount,
      },
    ]
  }

  if (transaction.type === 'expense') {
    return [
      {
        accountId: transaction.accountId,
        amount: -transaction.amount,
      },
    ]
  }

  if (!transaction.toAccountId || transaction.toAccountId === transaction.accountId) {
    return []
  }

  return [
    {
      accountId: transaction.accountId,
      amount: -transaction.amount,
    },
    {
      accountId: transaction.toAccountId,
      amount: transaction.amount,
    },
  ]
}

export function updateAccountBalancesInList(
  accounts: Account[],
  balanceUpdates: BalanceUpdate[],
) {
  const mergedUpdates = mergeBalanceUpdates(balanceUpdates)

  return accounts.map((account) => {
    const update = mergedUpdates.find((item) => item.accountId === account.id)

    if (!update) {
      return account
    }

    return {
      ...account,
      balance: cents(account.balance + update.amount),
    }
  })
}

export function mergeDebtRemainingUpdates(debtUpdates: DebtRemainingUpdate[]) {
  const updatesByDebt = new Map<string, number>()

  debtUpdates.forEach((update) => {
    const previousAmount = updatesByDebt.get(update.debtId) ?? 0
    updatesByDebt.set(update.debtId, cents(previousAmount + update.amount))
  })

  return Array.from(updatesByDebt.entries())
    .map(([debtId, amount]) => ({
      debtId,
      amount,
    }))
    .filter((update) => update.amount !== 0)
}

export function getDebtRemainingUpdatesForTransaction(
  transaction: Transaction,
  mode: 'apply' | 'reverse',
): DebtRemainingUpdate[] {
  if (
    !transaction.linkedDebtId ||
    transaction.type !== 'expense' ||
    transaction.category !== 'debt' ||
    transaction.amount <= 0
  ) {
    return []
  }

  return [
    {
      debtId: transaction.linkedDebtId,
      amount: mode === 'apply' ? -transaction.amount : transaction.amount,
    },
  ]
}

/** Une dépense « Épargne » remplit l'objectif, un revenu « Épargne » lié (retour) le vide. */
const savedAmount = ({ type, amount }: Transaction, mode: 'apply' | 'reverse') =>
  (type === 'income') === (mode === 'apply') ? -amount : amount

export function mergeSavingGoalAmountUpdates(goalUpdates: SavingGoalAmountUpdate[]) {
  const updatesByGoal = new Map<string, number>()

  goalUpdates.forEach((update) => {
    const previousAmount = updatesByGoal.get(update.goalId) ?? 0
    updatesByGoal.set(update.goalId, cents(previousAmount + update.amount))
  })

  return Array.from(updatesByGoal.entries())
    .map(([goalId, amount]) => ({
      goalId,
      amount,
    }))
    .filter((update) => update.amount !== 0)
}

export function getSavingGoalAmountUpdatesForTransaction(
  transaction: Transaction,
  mode: 'apply' | 'reverse',
): SavingGoalAmountUpdate[] {
  if (
    !transaction.linkedSavingGoalId ||
    transaction.type === 'transfer' ||
    transaction.category !== 'savings' ||
    transaction.amount <= 0
  ) {
    return []
  }

  return [
    {
      goalId: transaction.linkedSavingGoalId,
      amount: savedAmount(transaction, mode),
    },
  ]
}

export function mergeSinkingFundAmountUpdates(fundUpdates: SinkingFundAmountUpdate[]) {
  const updatesByFund = new Map<string, number>()

  fundUpdates.forEach((update) => {
    const previousAmount = updatesByFund.get(update.fundId) ?? 0
    updatesByFund.set(update.fundId, cents(previousAmount + update.amount))
  })

  return Array.from(updatesByFund.entries())
    .map(([fundId, amount]) => ({
      fundId,
      amount,
    }))
    .filter((update) => update.amount !== 0)
}

export function getSinkingFundAmountUpdatesForTransaction(
  transaction: Transaction,
  mode: 'apply' | 'reverse',
): SinkingFundAmountUpdate[] {
  if (
    !transaction.linkedSinkingFundId ||
    transaction.type === 'transfer' ||
    transaction.category !== 'savings' ||
    transaction.amount <= 0
  ) {
    return []
  }

  return [
    {
      fundId: transaction.linkedSinkingFundId,
      amount: savedAmount(transaction, mode),
    },
  ]
}

export function upsertMonthlyBudgetInList(
  monthlyBudgets: MonthlyBudget[],
  savedBudget: MonthlyBudget,
) {
  const alreadyExists = monthlyBudgets.some((budget) => {
    return budget.id === savedBudget.id
  })

  if (alreadyExists) {
    return monthlyBudgets.map((budget) => {
      if (budget.id !== savedBudget.id) {
        return budget
      }

      return savedBudget
    })
  }

  const sameCategoryAndMonthExists = monthlyBudgets.some((budget) => {
    return (
      budget.category === savedBudget.category &&
      budget.month === savedBudget.month
    )
  })

  if (sameCategoryAndMonthExists) {
    return monthlyBudgets.map((budget) => {
      const isSameBudget =
        budget.category === savedBudget.category &&
        budget.month === savedBudget.month

      if (!isSameBudget) {
        return budget
      }

      return savedBudget
    })
  }

  return [savedBudget, ...monthlyBudgets]
}
