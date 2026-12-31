import { describe, expect, it } from 'vitest'
import { getFinancialHealth } from '../components/dashboard/dashboardHelpers'
import { getMonthlySeries } from '../components/stats/statsHelpers'
import { getBudgetTotals, getBudgetUsages } from '../services/budgetStatsService'
import { buildTransactionRows, monthlyReportToCsv, transactionsToCsv } from '../services/exportService'
import { getFinancialTips } from '../services/financialTipsService'
import type { RecurringPayment, Transaction } from '../types/budget'
import { buildCategoryMix, buildSpendingCalendar, buildSpendingPace } from './chartData'
import { getEndOfMonthForecast } from './endOfMonth'
import { filterMovements, NO_FILTERS, sumMovements } from './movementFilter'
import { describeMonthResult, getSavingsRate, movementLabel, spentByCategory, sumIncome, sumSetAside, sumSpent } from './spending'
import { getAverageSpending } from './spendingHabits'

let id = 0
const move = (type: Transaction['type'], category: Transaction['category'], amount: number, extra: Partial<Transaction> = {}): Transaction => ({
  id: String((id += 1)), title: 'X', type, category, amount, accountId: 'current', date: '2026-12-10', ...extra,
})
const goal = { linkedSavingGoalId: 'g1', savingRef: 'g1' }
const spending = [move('income', 'salary', 2000), move('expense', 'groceries', 35.3)]
const month = [...spending, move('expense', 'savings', 500, goal)]
const today = new Date(2026, 11, 20)
const budget = (category: Transaction['category'], limit: number) => ({ id: category, category, limit, month: '2026-12' })

describe('mettre de côté n’est pas dépenser', () => {
  it('2 000 € de revenus, 35,30 € de courses, 500 € mis de côté : 98 %', () => {
    expect([sumIncome(month), sumSpent(month), sumSetAside(month)]).toEqual([2000, 35.3, { total: 500, invested: 0 }])
    expect(getSavingsRate(2000, 35.3)).toBe(98)
    expect(sumMovements(month)).toMatchObject({ income: 2000, expenses: 35.3, net: 1964.7, setAside: { total: 500 } })
  })

  it('la même chose saisie à la main, en Épargne ou en Investissements', () => {
    const typed = [...spending, move('expense', 'savings', 300), move('expense', 'investment', 200)]
    expect(sumSpent(typed)).toBe(35.3)
    expect(sumSetAside(typed)).toEqual({ total: 500, invested: 200 })
    expect([...spentByCategory(typed).keys()]).toEqual(['groceries'])
  })

  it('un retour se déduit, sans devenir un revenu ; un virement et des intérêts n’en sont pas', () => {
    const back = move('income', 'savings', 200, goal)
    expect(sumSetAside([...month, back]).total).toBe(300)
    expect(sumSetAside([back]).total).toBe(-200)
    expect([sumIncome([...month, back]), sumSpent([...month, back])]).toEqual([2000, 35.3])
    const neutral = [move('transfer', 'transfer', 100), move('income', 'savings', 12)]
    expect([sumSetAside(neutral).total, sumIncome(neutral)]).toEqual([0, 12])
  })

  it('les graphiques, le calendrier et l’évolution ne la voient pas', () => {
    expect(buildCategoryMix(month, '2026-12').map((item) => [item.id, item.share])).toEqual([['groceries', 1]])
    expect(buildSpendingPace(month, '2026-12', today).currentTotal).toBe(35.3)
    expect(getMonthlySeries(month, '2026-12', 1)[0]).toMatchObject({ income: 2000, expenses: 35.3 })
    expect(buildSpendingCalendar(month, '2026-12', today)).toEqual(buildSpendingCalendar(spending, '2026-12', today))
  })

  it('sans revenu noté, aucun reproche', () => {
    expect(describeMonthResult(0, 0)).not.toMatch(/dépensé plus/)
    expect(describeMonthResult(0, 35.3)).not.toMatch(/dépensé plus/)
    expect(describeMonthResult(30, 35.3)).toMatch(/dépensé plus/)
    expect(getSavingsRate(0, 35.3)).toBeNull()
  })
})

describe('budget Épargne', () => {
  it('suit les versements, sans alerte ni place dans le « dépensé »', () => {
    const usages = getBudgetUsages(month, [budget('savings', 200), budget('groceries', 100)], '2026-12')
    expect(usages.find((usage) => usage.isSetAside)).toMatchObject({ spent: 500, limit: 200, status: 'safe' })
    expect(getBudgetTotals(usages)).toMatchObject({ spent: 35.3, limit: 100, count: 1, alerts: [] })
    expect(getAverageSpending(month, 'savings', '2027-01')?.amount).toBe(500)
  })
})

describe('note, conseils et fin de mois', () => {
  it('mettre de côté ne change pas la note, et annonce 98 %', () => {
    const health = (list: Transaction[]) =>
      getFinancialHealth({ monthlyIncome: sumIncome(list), monthlyBalance: sumIncome(list) - sumSpent(list), alertCount: 0, budgetCount: 0 })
    expect(health(month)).toEqual(health(spending))
    expect(health(month)?.message).toMatch(/environ 98\s%/)
  })

  it('l’argent déjà mis de côté n’est plus de la marge', () => {
    const margin = (monthlySetAside: number) =>
      getFinancialTips({
        monthlyIncome: 2000, monthlyBalance: 500, monthlySetAside, budgetUsages: [], recurringMonthlyTotal: 0,
        savingGoals: [], sinkingFunds: [], subscriptionCandidatesCount: 0, forecast: null,
      }).filter(({ message }) => message.includes('Vous dégagez'))
    expect(margin(100)[0].message).toMatch(/400,00/)
    expect(margin(500)).toEqual([])
  })

  it('un versement fixe baisse le solde prévu, pas le résultat du mois', () => {
    const accounts = [{ id: 'current', type: 'current' as const, balance: 1000 }]
    const saving: RecurringPayment = { id: 'r', title: 'Livret', amount: 150, category: 'savings', accountId: 'current', dayOfMonth: 28, isActive: true, type: 'expense' }
    const without = getEndOfMonthForecast({ accounts, transactions: spending, recurringPayments: [], today })
    const with150 = getEndOfMonthForecast({ accounts, transactions: spending, recurringPayments: [saving], today })
    expect(with150.projectedEndBalance).toBeCloseTo(without.projectedEndBalance - 150, 2)
    expect(with150.projectedMonthResult).toBeCloseTo(without.projectedMonthResult, 2)
    expect([with150.upcomingSetAside, with150.upcomingRecurring, with150.usualMonth]).toEqual([150, 0, without.usualMonth])
  })

  it('un achat payé par un objectif est une dépense, mais pas un rythme quotidien', () => {
    const accounts = [{ id: 'current', type: 'current' as const, balance: 1000 }]
    const bought = [...spending, move('income', 'savings', 500, goal), move('expense', 'leisure', 500, goal)]
    const base = getEndOfMonthForecast({ accounts, transactions: spending, recurringPayments: [], today })
    const after = getEndOfMonthForecast({ accounts, transactions: bought, recurringPayments: [], today })
    expect(after.dailyPace).toBe(base.dailyPace)
    expect(after.projectedMonthResult).toBeCloseTo(base.projectedMonthResult - 500, 2)
  })
})

describe('filtres et relevés', () => {
  const names = { accountName: () => '', categoryName: () => '' }

  it('le filtre « Dépenses » ne montre pas l’argent mis de côté', () => {
    const list = [...month, move('income', 'savings', 100, goal)]
    const amounts = (type: 'expense' | 'income' | 'saved') =>
      filterMovements(list, { ...NO_FILTERS, type }, names).map(({ amount }) => amount).sort((a, b) => a - b)
    expect([amounts('expense'), amounts('income'), amounts('saved')]).toEqual([[35.3], [2000], [100, 500]])
  })

  it('le type et le relevé du mois disent « Mis de côté »', () => {
    expect(month.map(movementLabel)).toEqual(['Revenu', 'Dépense', 'Mis de côté'])
    expect(movementLabel(move('income', 'savings', 1, goal))).toBe('Retour d’épargne')
    const csv = transactionsToCsv(buildTransactionRows(month, { getAccountName: () => '', getCategoryName: () => 'Épargne' }))
    expect(csv.split('\r\n')[3]).toContain(';Mis de côté;')

    const statement = monthlyReportToCsv(
      [{ categoryName: 'Épargne', emoji: '', income: 0, expenses: 0, setAside: 500 }],
      { monthKey: '2026-12', monthLabel: 'décembre 2026', holderLabel: 'Toutes', totals: { income: 2000, expenses: 35.3, net: 1964.7, setAside: { total: 500, invested: 0 } } },
    ).split('\r\n')
    expect(statement).toContain('Épargne;0,00;0,00;500,00;0,00')
    expect(statement).toContain('Total;2000,00;35,30;500,00;1964,70')
    expect(statement.at(-1)).toBe('Taux d’épargne;98 %')
  })
})
