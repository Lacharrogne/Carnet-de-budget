import { type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  BarChart3,
  CalendarDays,
  Landmark,
  Lightbulb,
  PiggyBank,
  Plus,
  ReceiptText,
  Repeat2,
  ShieldCheck,
  Target,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import { useBudgetData } from '../context/useBudgetData'
import { useHolderFilter } from '../context/useHolderFilter'
import {
  filterAccountsByHolder,
  filterTransactionsByHolder,
} from '../lib/holderFilter'
import {
  getBudgetUsages,
  getCategoryById,
  getCurrentMonthKey,
  getEndOfMonthForecast,
  getMonthLabel,
} from '../services/budgetStatsService'
import { detectSubscriptions } from '../services/subscriptionDetectionService'
import {
  getFinancialTips,
  type FinancialTip,
} from '../services/financialTipsService'
import type { Transaction } from '../types/budget'
import { formatCurrency, formatOutflow } from '../utils/formatCurrency'
import ChloeBust from '../components/playful/ChloeBust'
import DailyReminder from '../components/playful/DailyReminder'
import { buildBudgetReminders } from '../lib/budgetReminders'
import { buildTrialReminder } from '../lib/reminders'
import { useEntitlement } from '../hooks/useEntitlement'
import { SUBSCRIPTION_HUB_URL } from '../config/subscription'
import {
  type StatVariant,
  type SetupStep,
  formatDate,
  getDaysBeforePayment,
  getNextPaymentLabel,
  getProgress,
  getTransactionDateValue,
  getFinancialHealth,
  tipToneStyles,
} from '../components/dashboard/dashboardHelpers'
import { HealthScoreCard } from '../components/dashboard/HealthScoreCard'
import { SectionHeader } from '../components/dashboard/SectionHeader'
import { ForecastCard } from '../components/dashboard/ForecastCard'
import {
  SetupProgressSection,
  NewUserDashboard,
} from '../components/dashboard/NewUserDashboard'

function TipCard({ tip }: { tip: FinancialTip }) {
  const styles = tipToneStyles[tip.tone]
  const Icon = styles.Icon

  return (
    <article className={`flex flex-col rounded-[1.5rem] border p-5 ${styles.card}`}>
      <div className="flex items-start gap-3">
        <div className={`shrink-0 rounded-2xl p-2.5 ${styles.icon}`}>
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0">
          <p className="font-display text-base font-semibold text-slate-950">
            {tip.title}
          </p>
          <p className="mt-1.5 text-sm leading-6 text-slate-600">
            {tip.message}
          </p>
        </div>
      </div>

      {tip.href && tip.actionLabel && (
        <Link
          to={tip.href}
          className={`mt-3 inline-flex w-fit items-center gap-1 text-sm font-bold transition ${styles.link}`}
        >
          {tip.actionLabel}
          <span aria-hidden>→</span>
        </Link>
      )}
    </article>
  )
}

function PageStatCard({
  title,
  value,
  description,
  icon,
  variant,
}: {
  title: string
  value: string
  description: string
  icon: ReactNode
  variant: StatVariant
}) {
  const variants = {
    emerald: 'border-slate-900 bg-emerald-100 text-emerald-900 shadow-md',
    blue: 'border-slate-900 bg-blue-100 text-blue-900 shadow-md',
    rose: 'border-slate-900 bg-rose-100 text-rose-900 shadow-md',
    amber: 'border-slate-900 bg-amber-100 text-amber-900 shadow-md',
    violet: 'border-slate-900 bg-violet-100 text-violet-900 shadow-md',
  }

  const iconVariants = {
    emerald: 'bg-emerald-100 text-emerald-700',
    blue: 'bg-blue-100 text-blue-700',
    rose: 'bg-rose-100 text-rose-700',
    amber: 'bg-amber-100 text-amber-700',
    violet: 'bg-violet-100 text-violet-700',
  }

  return (
    <article className={`rounded-[1.75rem] border p-5 ${variants[variant]}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="tabular mt-3 text-3xl font-black tracking-tight">
            {value}
          </p>
          <p className="mt-2 text-sm opacity-75">{description}</p>
        </div>

        <div className={`rounded-2xl p-3 ${iconVariants[variant]}`}>
          {icon}
        </div>
      </div>
    </article>
  )
}

function TransactionLine({ transaction }: { transaction: Transaction }) {
  const category = getCategoryById(transaction.category)
  const isIncome = transaction.type === 'income'
  const isTransfer = transaction.type === 'transfer'

  const amountLabel = isTransfer
    ? `↔ ${formatCurrency(transaction.amount)}`
    : `${isIncome ? '+' : '-'}${formatCurrency(transaction.amount)}`

  const amountColor = isTransfer
    ? 'text-blue-700'
    : isIncome
      ? 'text-emerald-700'
      : 'text-rose-700'

  const cardColor = isTransfer
    ? 'border-blue-100 bg-blue-50'
    : isIncome
      ? 'border-emerald-100 bg-emerald-50'
      : 'border-rose-100 bg-rose-50'

  return (
    <article className="rounded-[1.5rem] border border-stone-100 bg-stone-50 p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`rounded-2xl border p-3 ${cardColor}`}>
            <span className="text-xl">{isTransfer ? '↔️' : category.emoji}</span>
          </div>

          <div className="min-w-0">
            <p className="truncate font-black text-slate-950">
              {transaction.title}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {isTransfer ? 'Virement' : category.name} ·{' '}
              {formatDate(transaction.date)}
            </p>
          </div>
        </div>

        <p className={`font-black ${amountColor}`}>{amountLabel}</p>
      </div>
    </article>
  )
}

export default function DashboardPage() {
  const {
    accounts,
    transactions: allTransactions,
    monthlyBudgets,
    recurringPayments: allRecurringPayments,
    savingGoals,
    sinkingFunds,
    debts,
    investments,
  } = useBudgetData()

  const { selectedHolder } = useHolderFilter()
  const entitlement = useEntitlement()

  // Filtre « par personne » : comptes, transactions et charges récurrentes du
  // titulaire sélectionné. (Objectifs, dettes et placements restent globaux :
  // ils ne sont pas rattachés à un titulaire de compte.)
  const visibleAccounts = filterAccountsByHolder(accounts, selectedHolder)
  const transactions = filterTransactionsByHolder(
    allTransactions,
    accounts,
    selectedHolder,
  )
  const visibleAccountIds = new Set(
    visibleAccounts.map((account) => account.id),
  )
  const recurringPayments =
    selectedHolder === 'all'
      ? allRecurringPayments
      : allRecurringPayments.filter((payment) =>
          visibleAccountIds.has(payment.accountId),
        )

  const monthKey = getCurrentMonthKey()
  const monthLabel = getMonthLabel(monthKey)

  const hasAccounts = accounts.length > 0
  const hasTransactions = transactions.length > 0
  const hasBudgets = monthlyBudgets.length > 0
  const hasRecurringPayments = recurringPayments.length > 0
  const hasSavingsProjects = savingGoals.length > 0 || sinkingFunds.length > 0
  const hasDebts = debts.length > 0
  const hasInvestments = investments.length > 0

  const hasAnyData =
    hasAccounts ||
    hasTransactions ||
    hasBudgets ||
    hasRecurringPayments ||
    hasSavingsProjects ||
    hasDebts ||
    hasInvestments

  const setupSteps: SetupStep[] = [
    {
      title: 'Créer un compte',
      description: 'Base indispensable pour lier vos mouvements.',
      href: '/comptes',
      cta: 'Commencer',
      isCompleted: hasAccounts,
      icon: <Landmark className="h-5 w-5" />,
      variant: 'emerald',
    },
    {
      title: 'Ajouter un mouvement',
      description: 'Revenu, dépense ou virement entre comptes.',
      href: hasAccounts ? '/transactions?action=new' : '/comptes',
      cta: hasAccounts ? 'Ajouter' : 'Compte requis',
      isCompleted: hasTransactions,
      icon: <ReceiptText className="h-5 w-5" />,
      variant: 'blue',
    },
    {
      title: 'Créer un budget',
      description: 'Fixer une limite mensuelle par catégorie.',
      href: '/budgets?action=new',
      cta: 'Créer',
      isCompleted: hasBudgets,
      icon: <PiggyBank className="h-5 w-5" />,
      variant: 'amber',
    },
    {
      title: 'Fixer un objectif',
      description: 'Projet, épargne ou placement à suivre.',
      href: '/objectifs?action=new',
      cta: 'Prévoir',
      isCompleted: hasSavingsProjects || hasInvestments,
      icon: <Target className="h-5 w-5" />,
      variant: 'violet',
    },
  ]

  const completedSetupSteps = setupSteps.filter((step) => step.isCompleted)
  const setupProgress = Math.round(
    (completedSetupSteps.length / setupSteps.length) * 100,
  )

  if (!hasAnyData) {
    return <NewUserDashboard steps={setupSteps} />
  }

  const monthlyTransactions = transactions.filter((transaction) => {
    return transaction.date.startsWith(monthKey)
  })

  const monthlyIncome = monthlyTransactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const monthlyExpenses = monthlyTransactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const monthlyBalance = monthlyIncome - monthlyExpenses

  const liquidAccountsTotal = visibleAccounts
    .filter((account) => account.type !== 'investment')
    .reduce((total, account) => total + account.balance, 0)

  const totalDebts = debts.reduce((total, debt) => {
    return total + debt.remainingAmount
  }, 0)

  const totalInvestments = investments.reduce((total, investment) => {
    return total + investment.currentValue
  }, 0)

  const netWorth = liquidAccountsTotal + totalInvestments - totalDebts

  const budgetUsages = getBudgetUsages(transactions, monthlyBudgets, monthKey)

  const totalBudgetLimit = budgetUsages.reduce((total, budget) => {
    return total + budget.limit
  }, 0)

  const totalBudgetSpent = budgetUsages.reduce((total, budget) => {
    return total + budget.spent
  }, 0)

  const totalBudgetRemaining = totalBudgetLimit - totalBudgetSpent

  const alertBudgets = budgetUsages.filter((budget) => {
    return budget.status === 'warning' || budget.status === 'danger'
  })

  const activeRecurringPayments = recurringPayments.filter((payment) => {
    return payment.isActive && payment.type !== 'income'
  })

  const recurringMonthlyTotal = activeRecurringPayments.reduce(
    (total, payment) => {
      return total + payment.amount
    },
    0,
  )

  const nextRecurringPayments = [...activeRecurringPayments]
    .sort((firstPayment, secondPayment) => {
      return (
        getDaysBeforePayment(firstPayment.dayOfMonth) -
        getDaysBeforePayment(secondPayment.dayOfMonth)
      )
    })
    .slice(0, 3)

  const goalsPreview = [
    ...savingGoals.map((goal) => ({
      id: goal.id,
      emoji: goal.emoji,
      title: goal.title,
      currentAmount: goal.currentAmount,
      targetAmount: goal.targetAmount,
      label: 'Objectif',
    })),
    ...sinkingFunds.map((fund) => ({
      id: fund.id,
      emoji: fund.emoji,
      title: fund.title,
      currentAmount: fund.currentAmount,
      targetAmount: fund.targetAmount,
      label: 'Fonds',
    })),
  ]
    .filter((goal) => goal.currentAmount < goal.targetAmount)
    .sort((firstGoal, secondGoal) => {
      return (
        getProgress(secondGoal.currentAmount, secondGoal.targetAmount) -
        getProgress(firstGoal.currentAmount, firstGoal.targetAmount)
      )
    })
    .slice(0, 3)

  const recentTransactions = [...transactions]
    .sort((firstTransaction, secondTransaction) => {
      return (
        getTransactionDateValue(secondTransaction) -
        getTransactionDateValue(firstTransaction)
      )
    })
    .slice(0, 5)

  const financialHealth = getFinancialHealth({
    monthlyIncome,
    monthlyBalance,
    alertCount: alertBudgets.length,
    budgetCount: budgetUsages.length,
  })

  const endOfMonthForecast = getEndOfMonthForecast({
    transactions,
    recurringPayments,
    liquidBalance: liquidAccountsTotal,
    monthIncome: monthlyIncome,
    monthExpenses: monthlyExpenses,
    monthKey,
  })

  const subscriptionCandidatesCount = detectSubscriptions(
    transactions,
    recurringPayments,
  ).length

  const financialTips = getFinancialTips({
    monthlyIncome,
    monthlyBalance,
    budgetUsages,
    recurringMonthlyTotal,
    savingGoals,
    sinkingFunds,
    subscriptionCandidatesCount,
    forecast: endOfMonthForecast,
  })

  const trialReminder = buildTrialReminder(
    entitlement.status,
    entitlement.daysLeft,
    SUBSCRIPTION_HUB_URL,
  )
  const dailyReminders = [
    ...(trialReminder ? [trialReminder] : []),
    ...buildBudgetReminders(allRecurringPayments, new Date(), formatCurrency),
  ]

  return (
    <div className="space-y-6">
      <DailyReminder reminders={dailyReminders} />
      <section className="animate-rise overflow-hidden rounded-[1.75rem] border border-slate-900 bg-emerald-500 shadow-lg">
        <div className="relative p-6 md:p-8">
          <div className="absolute -right-6 -top-8 h-52 w-52 rounded-full bg-emerald-300/40 blur-3xl" />
          <div className="absolute bottom-0 right-24 h-36 w-36 rounded-full bg-amber-300/45 blur-3xl" />
          <div className="absolute -bottom-10 left-8 h-40 w-40 rounded-full bg-sky-200/35 blur-3xl" />

          <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-center">
            <div>
              <p className="inline-flex -rotate-2 rounded-full bg-amber-300 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.12em] text-slate-900 shadow-sm">
                {getMonthLabel(monthKey)}
              </p>

              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-950 md:text-[2.6rem] md:leading-[1.1]">
                Voilà où en est votre argent
              </h1>

              <p className="mt-3 max-w-2xl text-sm font-semibold leading-6 text-slate-900">
                Une vue calme et complète pour{' '}
                <span className="font-bold text-slate-950">{monthLabel}</span> :
                ce qui rentre, ce qui sort, ce qu’il reste et ce qui mérite votre
                attention.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to={hasAccounts ? '/transactions?action=new' : '/comptes'}
                  className="flex w-fit items-center gap-2 rounded-full bg-slate-900 px-5 py-3 font-display text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5"
                >
                  <Plus className="h-4 w-4" />
                  {hasAccounts ? 'Ajouter une transaction' : 'Créer un compte'}
                </Link>

                <Link
                  to="/calendrier"
                  className="flex w-fit items-center gap-2 rounded-full bg-white px-5 py-3 font-display text-sm font-semibold text-slate-900 shadow-md transition hover:-translate-y-0.5"
                >
                  <CalendarDays className="h-4 w-4" />
                  Voir le calendrier
                </Link>
              </div>
            </div>

            <div className="relative pt-24 sm:pt-28">
              {/* Chloé, tirelire sous le bras, veille sur le mois */}
              <ChloeBust
                emojis={['💚', '🪙', '✨']}
                className="absolute right-6 top-0 h-[8.5rem] w-auto sm:right-10 sm:h-[10rem]"
              />
              <div className="relative z-10">
            {financialHealth ? (
              <HealthScoreCard health={financialHealth} />
            ) : (
              <div className="flex items-center gap-4 rounded-[1.5rem] bg-white p-5 shadow-md">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <p className="text-sm leading-6 text-slate-600">
                  Ajoutez vos revenus du mois pour activer votre{' '}
                  <span className="font-bold text-slate-950">
                    score de santé financière
                  </span>
                  .
                </p>
              </div>
            )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {setupProgress < 100 && (
        <SetupProgressSection steps={setupSteps} setupProgress={setupProgress} />
      )}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <PageStatCard
          title="Argent disponible"
          value={formatCurrency(liquidAccountsTotal)}
          description="Comptes hors investissements"
          icon={<WalletCards className="h-5 w-5" />}
          variant={liquidAccountsTotal >= 0 ? 'emerald' : 'rose'}
        />

        <PageStatCard
          title="Reste du mois"
          value={formatCurrency(monthlyBalance)}
          description="Revenus - dépenses du mois"
          icon={<PiggyBank className="h-5 w-5" />}
          variant={monthlyBalance >= 0 ? 'amber' : 'rose'}
        />

        <PageStatCard
          title="Dépenses du mois"
          value={formatCurrency(monthlyExpenses)}
          description="Sorties du mois en cours"
          icon={<ReceiptText className="h-5 w-5" />}
          variant="rose"
        />

        <PageStatCard
          title="Patrimoine rapide"
          value={formatCurrency(netWorth)}
          description="Disponible + placements - dettes"
          icon={<TrendingUp className="h-5 w-5" />}
          variant={netWorth >= 0 ? 'blue' : 'rose'}
        />
      </section>

      {endOfMonthForecast && <ForecastCard forecast={endOfMonthForecast} />}

      {financialTips.length > 0 && (
        <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <SectionHeader
            eyebrow="Conseils pour vous"
            title="Vos pistes du moment"
            icon={<Lightbulb className="h-5 w-5" />}
          />

          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
            {financialTips.slice(0, 2).map((tip) => (
              <TipCard key={tip.id} tip={tip} />
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <SectionHeader
            eyebrow="Activité récente"
            title="Dernières transactions"
            icon={<ReceiptText className="h-5 w-5" />}
            action={
              <Link
                to="/transactions"
                className="hidden rounded-full bg-stone-100 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-stone-200 md:inline-flex"
              >
                Voir
              </Link>
            }
          />

          <div className="mt-6 space-y-3">
            {recentTransactions.length > 0 ? (
              recentTransactions.map((transaction) => (
                <TransactionLine
                  key={transaction.id}
                  transaction={transaction}
                />
              ))
            ) : (
              <div className="rounded-[1.5rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                <p className="text-3xl">{hasAccounts ? '🧾' : '🏦'}</p>

                <h3 className="mt-4 text-xl font-black text-slate-950">
                  {hasAccounts ? 'Aucune transaction' : 'Compte requis'}
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  {hasAccounts
                    ? 'Ajoutez une transaction pour alimenter votre cockpit.'
                    : 'Créez un compte avant d’ajouter vos premiers mouvements.'}
                </p>

                <Link
                  to={hasAccounts ? '/transactions?action=new' : '/comptes'}
                  className="mt-5 inline-flex rounded-full bg-emerald-500 shadow-sm px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-emerald-400"
                >
                  {hasAccounts ? 'Ajouter une transaction' : 'Créer un compte'}
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <SectionHeader
            eyebrow="Prochaines charges"
            title="À anticiper"
            icon={<Repeat2 className="h-5 w-5" />}
            action={
              <Link
                to="/abonnements"
                className="hidden rounded-full bg-stone-100 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-stone-200 md:inline-flex"
              >
                Gérer
              </Link>
            }
          />

          <div className="mt-6 rounded-[1.5rem] bg-rose-50 p-5">
            <p className="text-sm font-semibold text-rose-700">
              Charges fixes mensuelles
            </p>

            <p className="mt-2 text-3xl font-black text-rose-950">
              {formatCurrency(recurringMonthlyTotal)}
            </p>

            <p className="mt-2 text-sm text-rose-800/80">
              {activeRecurringPayments.length} paiement
              {activeRecurringPayments.length > 1 ? 's' : ''} actif
              {activeRecurringPayments.length > 1 ? 's' : ''}.
            </p>
          </div>

          <div className="mt-5 space-y-3">
            {nextRecurringPayments.length > 0 ? (
              nextRecurringPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="rounded-[1.25rem] bg-stone-50 p-4"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-black text-slate-950">
                        {payment.title}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {getNextPaymentLabel(payment.dayOfMonth)}
                      </p>
                    </div>

                    <p className="font-black text-rose-700">
                      {formatOutflow(payment.amount)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-[1.5rem] border border-dashed border-stone-200 bg-stone-50 p-6 text-center">
                <p className="text-3xl">🔁</p>

                <h3 className="mt-3 text-lg font-black text-slate-950">
                  Aucun abonnement
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Ajoutez vos charges fixes pour mieux anticiper votre mois.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <SectionHeader
            eyebrow="Budgets"
            title={
              hasBudgets
                ? `Reste ${formatCurrency(totalBudgetRemaining)}`
                : 'Aucun budget'
            }
            icon={<BarChart3 className="h-5 w-5" />}
            action={
              <Link
                to="/budgets"
                className="hidden rounded-full bg-stone-100 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-stone-200 md:inline-flex"
              >
                Voir
              </Link>
            }
          />

          {hasBudgets ? (
            <div className="mt-6 space-y-4">
              {budgetUsages.slice(0, 4).map((budget) => {
                const barColor =
                  budget.status === 'danger'
                    ? 'bg-rose-500'
                    : budget.status === 'warning'
                      ? 'bg-amber-400'
                      : 'bg-emerald-500'

                return (
                  <div key={budget.category.id}>
                    <div className="mb-2 flex items-center justify-between gap-4">
                      <p className="font-black text-slate-800">
                        {budget.category.emoji} {budget.category.name}
                      </p>

                      <p className="text-sm font-black text-slate-500">
                        {formatCurrency(budget.spent)} /{' '}
                        {formatCurrency(budget.limit)}
                      </p>
                    </div>

                    <div className="h-3 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{
                          width: `${Math.min(budget.percentage, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="mt-6 rounded-[1.5rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <p className="text-3xl">🐷</p>

              <h3 className="mt-4 text-xl font-black text-slate-950">
                Créez votre premier budget
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Fixez une limite par catégorie pour mieux suivre votre mois.
              </p>

              <Link
                to="/budgets?action=new"
                className="mt-5 inline-flex rounded-full bg-emerald-500 shadow-sm px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-emerald-400"
              >
                Créer un budget
              </Link>
            </div>
          )}
        </div>

        <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <SectionHeader
            eyebrow="Objectifs"
            title="Projets à alimenter"
            icon={<Target className="h-5 w-5" />}
            action={
              <Link
                to="/objectifs"
                className="hidden rounded-full bg-stone-100 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-stone-200 md:inline-flex"
              >
                Voir
              </Link>
            }
          />

          <div className="mt-6 space-y-3">
            {goalsPreview.length > 0 ? (
              goalsPreview.map((goal) => {
                const progress = getProgress(
                  goal.currentAmount,
                  goal.targetAmount,
                )

                return (
                  <div
                    key={`${goal.label}-${goal.id}`}
                    className="rounded-[1.5rem] bg-stone-50 p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-black text-slate-950">
                          {goal.emoji} {goal.title}
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          {goal.label} · {formatCurrency(goal.currentAmount)} /{' '}
                          {formatCurrency(goal.targetAmount)}
                        </p>
                      </div>

                      <p className="font-black text-violet-700">
                        {progress}&nbsp;%
                      </p>
                    </div>

                    <div className="h-3 overflow-hidden rounded-full bg-white">
                      <div
                        className="h-full rounded-full bg-violet-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="rounded-[1.5rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                <p className="text-3xl">🎯</p>

                <h3 className="mt-4 text-xl font-black text-slate-950">
                  Aucun objectif actif
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Ajoutez un objectif pour donner un but à votre argent.
                </p>

                <Link
                  to="/objectifs?action=new"
                  className="mt-5 inline-flex rounded-full bg-emerald-500 shadow-sm px-5 py-3 text-sm font-bold text-slate-900 transition hover:bg-emerald-400"
                >
                  Créer un objectif
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
