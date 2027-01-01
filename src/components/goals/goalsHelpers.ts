import { amountText, cents } from '../../lib/amounts'
import { localDateKey } from '../../lib/dateKey'
import { daysBetween } from '../../lib/reminders'
import type { SavingGoal, SinkingFund } from '../../types/budget'

export type GoalFormValues = {
  title: string
  emoji: string
  targetAmount: string
  currentAmount: string
  deadline: string
}

export type SinkingFundFormValues = {
  title: string
  emoji: string
  targetAmount: string
  currentAmount: string
  monthlyContribution: string
}

export type SaveMoneyFormValues = {
  accountId: string
  amount: string
}

export type SaveMoneyTarget =
  | {
      type: 'goal'
      goal: SavingGoal
    }
  | {
      type: 'fund'
      fund: SinkingFund
    }

export const GOAL_DRAFT_KEY = 'budget-goal-draft'

export function goalDraftHasContent(values: GoalFormValues): boolean {
  return Boolean(
    values.title.trim() ||
      values.targetAmount.trim() ||
      // « 0 » est la valeur de départ, pas une saisie.
      values.currentAmount.trim() !== defaultGoalFormValues.currentAmount,
  )
}

export const defaultGoalFormValues: GoalFormValues = {
  title: '',
  emoji: '🎯',
  targetAmount: '',
  currentAmount: '0',
  deadline: '',
}

export const SINKING_FUND_DRAFT_KEY = 'budget-fund-draft'

export function fundDraftHasContent(values: SinkingFundFormValues): boolean {
  return Boolean(
    values.title.trim() ||
      values.targetAmount.trim() ||
      values.monthlyContribution.trim(),
  )
}

export const defaultSinkingFundFormValues: SinkingFundFormValues = {
  title: '',
  emoji: '🐖',
  targetAmount: '',
  currentAmount: '0',
  monthlyContribution: '',
}

export const SAVE_MONEY_DRAFT_KEY = 'budget-savemoney-draft'

export type SaveMoneyDraft = {
  targetType: 'goal' | 'fund'
  targetId: string
  accountId: string
  amount: string
}

export const defaultSaveMoneyFormValues: SaveMoneyFormValues = {
  accountId: '',
  amount: '',
}

export function createGoalId() {
  return `goal-${Date.now()}`
}

export function createSinkingFundId() {
  return `sinking-fund-${Date.now()}`
}

export function getGoalFormValues(goal: SavingGoal): GoalFormValues {
  return {
    title: goal.title,
    emoji: goal.emoji,
    targetAmount: amountText(goal.targetAmount),
    currentAmount: amountText(goal.currentAmount),
    deadline: goal.deadline ?? '',
  }
}

export function getSinkingFundFormValues(fund: SinkingFund): SinkingFundFormValues {
  return {
    title: fund.title,
    emoji: fund.emoji,
    targetAmount: amountText(fund.targetAmount),
    currentAmount: amountText(fund.currentAmount),
    monthlyContribution: amountText(fund.monthlyContribution),
  }
}

export { parseAmount } from '../../lib/amounts'

export function getProgress(currentAmount: number, targetAmount: number) {
  if (targetAmount <= 0) {
    return 0
  }

  // 99,6 % n'est pas « Terminé » : il reste de l'argent à mettre de côté.
  if (currentAmount >= targetAmount) return 100
  return Math.max(0, Math.min(Math.round((currentAmount / targetAmount) * 100), 99))
}

export function getRemainingAmount(currentAmount: number, targetAmount: number) {
  return Math.max(targetAmount - currentAmount, 0)
}

export type DeadlinePlan = {
  isPast: boolean
  daysLeft: number
  monthsLeft: number
  monthlyNeeded: number
}

/** Plan d'épargne pour tenir une échéance : combien mettre de côté par mois. */
export function getDeadlinePlan(
  deadline: string,
  remainingAmount: number,
  nowMs: number,
): DeadlinePlan {
  // En jours du calendrier : le nombre ne doit pas changer entre le matin et le soir.
  const daysLeft = daysBetween(localDateKey(new Date(nowMs)), deadline.slice(0, 10))

  if (daysLeft < 0) {
    return { isPast: true, daysLeft, monthsLeft: 0, monthlyNeeded: 0 }
  }

  const monthsLeft = Math.max(1, Math.round(daysLeft / 30))
  const monthlyNeeded = Math.ceil(remainingAmount / monthsLeft)

  return { isPast: false, daysLeft, monthsLeft, monthlyNeeded }
}

/** Mensualités des fonds, plus ce que chaque objectif daté demande pour être prêt à temps. */
export function getMonthlyPlan(goals: SavingGoal[], funds: SinkingFund[], nowMs: number): number {
  const forFunds = funds.reduce((total, fund) => total + fund.monthlyContribution, 0)
  const forGoals = goals.reduce((total, goal) => {
    const remaining = getRemainingAmount(goal.currentAmount, goal.targetAmount)
    if (!goal.deadline || remaining <= 0) return total
    return total + getDeadlinePlan(goal.deadline, remaining, nowMs).monthlyNeeded
  }, 0)
  return cents(forFunds + forGoals)
}

export function getSaveMoneyTargetTitle(target: SaveMoneyTarget) {
  return target.type === 'goal' ? target.goal.title : target.fund.title
}

export function getSaveMoneyTargetEmoji(target: SaveMoneyTarget) {
  return target.type === 'goal' ? target.goal.emoji : target.fund.emoji
}

export function getSaveMoneyTargetCurrentAmount(target: SaveMoneyTarget) {
  return target.type === 'goal'
    ? target.goal.currentAmount
    : target.fund.currentAmount
}

export function getSaveMoneyTargetTargetAmount(target: SaveMoneyTarget) {
  return target.type === 'goal'
    ? target.goal.targetAmount
    : target.fund.targetAmount
}
