import { amountText } from '../../lib/amounts'
import { chooseAccounts } from '../../lib/accountChoice'
import type { Account, Transaction } from '../../types/budget'
import type { Debt } from '../../types/debt'

export type DebtFormValues = {
  title: string
  emoji: string
  totalAmount: string
  remainingAmount: string
  monthlyPayment: string
  interestRate: string
}

export type RepaymentFormValues = {
  accountId: string
  amount: string
}

export const REPAYMENT_DRAFT_KEY = 'budget-repayment-draft'

export type RepaymentDraft = {
  debtId: string
  accountId: string
  amount: string
}

export const DEBT_DRAFT_KEY = 'budget-debt-draft'

export function debtDraftHasContent(values: DebtFormValues): boolean {
  return Boolean(
    values.title.trim() ||
      values.totalAmount.trim() ||
      values.remainingAmount.trim() ||
      values.monthlyPayment.trim(),
  )
}

export const defaultDebtFormValues: DebtFormValues = {
  title: '',
  emoji: '💳',
  totalAmount: '',
  remainingAmount: '',
  monthlyPayment: '',
  interestRate: '0',
}

export function createDebtId() {
  return `debt-${Date.now()}`
}

export function getDebtFormValues(debt: Debt): DebtFormValues {
  return {
    title: debt.title,
    emoji: debt.emoji,
    totalAmount: amountText(debt.totalAmount),
    remainingAmount: amountText(debt.remainingAmount),
    monthlyPayment: amountText(debt.monthlyPayment),
    interestRate: String(debt.interestRate).replace('.', ','),
  }
}

export function getDefaultRepaymentFormValues(
  accounts: Account[],
  transactions: Transaction[],
  debt: Debt,
  presetAmount?: number,
): RepaymentFormValues {
  const defaultAmount =
    presetAmount ??
    Math.min(
      debt.monthlyPayment > 0 ? debt.monthlyPayment : debt.remainingAmount,
      debt.remainingAmount,
    )

  return {
    accountId: chooseAccounts('debt', accounts, { transactions }).accountId,
    amount: amountText(defaultAmount),
  }
}

export { parseAmount } from '../../lib/amounts'

export function getDebtProgress(debt: Debt) {
  if (debt.totalAmount <= 0) {
    return 0
  }

  const paidAmount = debt.totalAmount - debt.remainingAmount

  if (debt.remainingAmount <= 0) return 100
  return Math.max(0, Math.min(Math.round((paidAmount / debt.totalAmount) * 100), 99))
}

export function getRemainingMonths(debt: Debt) {
  if (debt.monthlyPayment <= 0 || debt.remainingAmount <= 0) {
    return 0
  }

  return Math.ceil(debt.remainingAmount / debt.monthlyPayment)
}
