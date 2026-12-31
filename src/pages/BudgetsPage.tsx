import { useState, type FormEvent } from 'react'
import EnvelopesCard from '../components/budgets/EnvelopesCard'
import { useSearchParams } from 'react-router'
import {
  AlertTriangle,
  CheckCircle2,
  Gauge,
  PiggyBank,
  Plus,
  ReceiptText,
  RotateCcw,
  TrendingDown,
  WalletCards,
} from 'lucide-react'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import MonthSwitcher from '../components/layout/MonthSwitcher'
import { getToAssign } from '../lib/envelopes'
import { getAverageSpending } from '../lib/spendingHabits'
import { useSaving } from '../hooks/useSaving'
import { useBudgetData } from '../context/useBudgetData'
import { useSelectedMonth } from '../context/useSelectedMonth'
import { getBudgetTotals, getBudgetUsages } from '../services/budgetStatsService'
import type { BudgetCategoryId } from '../types/budget'
import { formatCurrency } from '../utils/formatCurrency'
import StatCard from '../components/ui/StatCard'
import {
  type BudgetFilter,
  type BudgetFormValues,
  defaultBudgetFormValues,
  getAvailableBudgetCategories,
  getBudgetStatusClasses,
  getFirstCategoryWithoutBudget,
  parseBudgetAmount,
  hasBudgetForCategory,
} from '../components/budgets/budgetsHelpers'
import { EmptyBudgetsGuide } from '../components/budgets/EmptyBudgetsGuide'
import { FilterButton } from '../components/budgets/FilterButton'
import { BudgetCategoryCard } from '../components/budgets/BudgetCategoryCard'
import { BudgetFormModal } from '../components/budgets/BudgetFormModal'

export default function BudgetsPage() {
  const { isSaving, save } = useSaving()
  const {
    transactions,
    recurringPayments,
    monthlyBudgets,
    addMonthlyBudget,
    copyMonthlyBudgets,
    updateMonthlyBudgetLimit,
    clearMonthlyBudgets,
    deleteMonthlyBudget,
  } = useBudgetData()

  const [activeFilter, setActiveFilter] = useState<BudgetFilter>('all')
  const [isBudgetFormOpen, setIsBudgetFormOpen] = useState(false)
  const [isResetModalOpen, setIsResetModalOpen] = useState(false)
  const [budgetFormValues, setBudgetFormValues] = useState<BudgetFormValues>(
    defaultBudgetFormValues,
  )
  const [budgetFormError, setBudgetFormError] = useState('')

  const [searchParams, setSearchParams] = useSearchParams()
  const action = searchParams.get('action')
  const shouldShowBudgetForm = isBudgetFormOpen || action === 'new'

  const { monthKey, monthLabel, currentMonthKey, isNextMonth } = useSelectedMonth({ canPrepare: true })
  // Pour le mois suivant, le mois en cours est trop incomplet pour la moyenne.
  const averageMonth = isNextMonth ? currentMonthKey : monthKey

  const availableCategories = getAvailableBudgetCategories(
    monthlyBudgets,
    monthKey,
  )

  const firstCategoryWithoutBudget = getFirstCategoryWithoutBudget(
    monthlyBudgets,
    monthKey,
  )

  const displayedBudgetFormValues =
    action === 'new' &&
    !isBudgetFormOpen &&
    budgetFormValues.category === defaultBudgetFormValues.category &&
    budgetFormValues.limit === ''
      ? {
          category: firstCategoryWithoutBudget.id,
          limit: '',
        }
      : budgetFormValues

  const budgetUsages = getBudgetUsages(transactions, monthlyBudgets, monthKey)
  const hasBudgets = budgetUsages.length > 0
  const expectedIncome = getToAssign([], recurringPayments, [], monthKey).income

  const totalBudget = budgetUsages.reduce((total, budget) => {
    return total + budget.limit
  }, 0)

  // L'épargne a sa propre carte : ni « dépensé », ni alerte.
  const spending = getBudgetTotals(budgetUsages)
  const hasSavingBudget = spending.count < budgetUsages.length
  const total = spending.progress
  const totalRemaining = total.remaining
  const isOverBudget = total.status === 'danger'

  const alertsCount = spending.alerts.length

  const safeBudgets = budgetUsages.filter((budget) => budget.status === 'safe')

  const warningBudgets = budgetUsages.filter(
    (budget) => budget.status === 'warning',
  )

  const dangerBudgets = budgetUsages.filter(
    (budget) => budget.status === 'danger',
  )

  const filteredBudgets = budgetUsages.filter((budget) => {
    if (activeFilter === 'all' || isNextMonth) {
      return true
    }

    if (activeFilter === 'safe') {
      return budget.status === 'safe'
    }

    if (activeFilter === 'warning') {
      return budget.status === 'warning'
    }

    return budget.status === 'danger'
  })

  function handleLimitChange(categoryId: BudgetCategoryId, value: number) {
    return updateMonthlyBudgetLimit(categoryId, Math.max(value, 0), monthKey)
  }

  function clearActionParam() {
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.delete('action')
    setSearchParams(nextSearchParams, { replace: true })
  }

  function openBudgetForm() {
    const nextCategory = getFirstCategoryWithoutBudget(monthlyBudgets, monthKey)

    setBudgetFormValues({
      category: nextCategory.id,
      limit: '',
    })
    setBudgetFormError('')
    setIsBudgetFormOpen(true)
  }

  function closeBudgetForm() {
    setIsBudgetFormOpen(false)
    setBudgetFormValues(defaultBudgetFormValues)
    setBudgetFormError('')

    if (action === 'new') {
      clearActionParam()
    }
  }

  async function handleBudgetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const limit = parseBudgetAmount(displayedBudgetFormValues.limit)

    if (availableCategories.length === 0) {
      setBudgetFormError('Tous les budgets sont déjà créés pour ce mois.')
      return
    }

    if (!displayedBudgetFormValues.category) {
      setBudgetFormError('Choisissez une catégorie.')
      return
    }

    if (
      hasBudgetForCategory({
        monthlyBudgets,
        monthKey,
        categoryId: displayedBudgetFormValues.category,
      })
    ) {
      setBudgetFormError(
        'Cette catégorie possède déjà un budget pour ce mois.',
      )
      return
    }

    if (!Number.isFinite(limit) || limit <= 0) {
      setBudgetFormError('Indiquez un budget supérieur à 0.')
      return
    }

    const isSaved = await save(
      () =>
        addMonthlyBudget({
          id: `${monthKey}-${displayedBudgetFormValues.category}`,
          month: monthKey,
          category: displayedBudgetFormValues.category,
          limit,
        }),
      setBudgetFormError,
    )
    if (!isSaved) return

    setBudgetFormValues(defaultBudgetFormValues)
    setBudgetFormError('')
    setIsBudgetFormOpen(false)

    if (action === 'new') {
      clearActionParam()
    }
  }

  function confirmResetBudgets() {
    void clearMonthlyBudgets(monthKey)
    setIsResetModalOpen(false)
  }

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden bg-violet-100 rounded-3xl shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="pop-eyebrow">
                Budgets · {monthLabel}
              </p>

              <h1 className="pop-title mt-2">
                {isNextMonth ? `Préparer ${monthLabel}` : 'Vos budgets du mois'}
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                {isNextMonth
                  ? 'Fixez vos limites à l’avance. Elles s’appliqueront dès le 1er, et le mois en cours ne change pas.'
                  : 'Suivez vos limites par catégorie. Les budgets se mettent à jour automatiquement avec vos dépenses du mois. Les revenus et les virements internes ne comptent pas dans les budgets. Le budget Épargne suit ce que vous mettez de côté.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <MonthSwitcher canPrepare />

              <button
                type="button"
                onClick={openBudgetForm}
                className="pop-btn pop-btn-primary"
              >
                <Plus className="h-4 w-4" />
                Nouveau budget
              </button>

              {hasBudgets && (
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(true)}
                  className="pop-btn pop-btn-secondary"
                >
                  <RotateCcw className="h-4 w-4" />
                  Vider ce mois
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <EnvelopesCard
        transactions={transactions}
        recurringPayments={recurringPayments}
        monthlyBudgets={monthlyBudgets}
        monthKey={monthKey}
        isNextMonth={isNextMonth}
        onCopyBudgets={copyMonthlyBudgets}
      />

      {!hasBudgets && (
        <EmptyBudgetsGuide
          preparedMonth={isNextMonth ? monthLabel : undefined}
          onCreateBudget={openBudgetForm}
        />
      )}

      {hasBudgets && isNextMonth && (
        <section className="grid grid-cols-2 gap-3 md:gap-4">
          <StatCard
            title="Total prévu"
            value={formatCurrency(totalBudget)}
            description={`${budgetUsages.length} budget${budgetUsages.length > 1 ? 's' : ''} pour ${monthLabel}`}
            icon={<PiggyBank className="h-5 w-5" />}
            variant="emerald"
          />

          <StatCard
            title="Revenus fixes attendus"
            value={formatCurrency(expectedIncome)}
            description={expectedIncome > 0 ? 'Salaire et revenus récurrents' : 'Aucun revenu fixe noté'}
            icon={<WalletCards className="h-5 w-5" />}
            variant="blue"
          />
        </section>
      )}

      {spending.count > 0 && !isNextMonth && (
        <>
          <section className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
            <StatCard
              title="Budget total"
              value={formatCurrency(spending.limit)}
              description={hasSavingBudget ? 'Limite prévue, sans l’épargne' : 'Limite prévue ce mois-ci'}
              icon={<PiggyBank className="h-5 w-5" />}
              variant="emerald"
            />

            <StatCard
              title="Dépensé"
              value={formatCurrency(spending.spent)}
              description="Dépenses suivies dans les budgets"
              icon={<ReceiptText className="h-5 w-5" />}
              variant="rose"
            />

            <StatCard
              title="Restant"
              value={formatCurrency(totalRemaining)}
              description={isOverBudget ? 'Budget dépassé' : 'Budget disponible'}
              icon={<WalletCards className="h-5 w-5" />}
              variant={totalRemaining >= 0 ? 'blue' : 'rose'}
            />

            <StatCard
              title="Alertes"
              value={String(alertsCount)}
              description="Budgets proches ou dépassés"
              icon={<AlertTriangle className="h-5 w-5" />}
              variant={alertsCount > 0 ? 'amber' : 'emerald'}
            />
          </section>

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="pop-eyebrow">
                    Vue globale
                  </p>

                  <h2 className="mt-1 text-slate-950 text-2xl">
                    {isOverBudget && spending.limit <= 0
                      ? `Budget dépassé\u00a0: ${total.label}`
                      : `Budget utilisé à ${total.label}`}
                    </h2>
                </div>

                <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-700">
                  <Gauge className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-6 h-5 overflow-hidden rounded-full bg-stone-100">
                    <div
                      className={`h-full rounded-full ${
                        getBudgetStatusClasses(total.status).bar
                      }`}
                      style={{ width: `${Math.min(total.percentage, 100)}%` }}
                    />
                  </div>

                  <p className="mt-5 text-sm leading-6 text-slate-600">
                    Vous avez dépensé{' '}
                    <span className="tabular font-black text-slate-950">
                      {formatCurrency(spending.spent)}
                    </span>{' '}
                    sur un budget prévu de{' '}
                    <span className="tabular font-black text-slate-950">
                      {formatCurrency(spending.limit)}
                    </span>
                    . {isOverBudget ? 'Vous avez dépassé votre budget de' : 'Il vous reste donc'}{' '}
                    <span
                      className={`tabular font-black ${
                        isOverBudget ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(Math.abs(totalRemaining))}
                    </span>
                    .
                  </p>
            </div>

            <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="pop-eyebrow">
                    Filtrer
                  </p>

                  <h2 className="mt-1 text-slate-950 text-2xl">
                    Voir les priorités
                  </h2>
                </div>

                <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
                  <TrendingDown className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3">
                <FilterButton
                  label={`Tous les budgets (${budgetUsages.length})`}
                  isActive={activeFilter === 'all'}
                  onClick={() => setActiveFilter('all')}
                />

                <FilterButton
                  label={`Maîtrisés (${safeBudgets.length})`}
                  isActive={activeFilter === 'safe'}
                  onClick={() => setActiveFilter('safe')}
                />

                <FilterButton
                  label={`À surveiller (${warningBudgets.length})`}
                  isActive={activeFilter === 'warning'}
                  onClick={() => setActiveFilter('warning')}
                />

                <FilterButton
                  label={`Dépassés (${dangerBudgets.length})`}
                  isActive={activeFilter === 'danger'}
                  onClick={() => setActiveFilter('danger')}
                />
              </div>
            </div>
          </section>
        </>
      )}

      {hasBudgets && (
        <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="pop-eyebrow">
                Catégories
              </p>

              <h2 className="mt-1 text-slate-950 text-2xl">
                {filteredBudgets.length} budget
                {filteredBudgets.length > 1 ? 's' : ''}
              </h2>
            </div>

            <p className="text-sm text-slate-500">
              Les limites sont sauvegardées et modifiables à tout moment.
            </p>
          </div>

          <div className="mt-6 space-y-5">
            {filteredBudgets.length > 0 ? (
              filteredBudgets.map((budget) => (
                <BudgetCategoryCard
                  key={`${monthKey}-${budget.category.id}`}
                  categoryId={budget.category.id}
                  emoji={budget.category.emoji}
                  name={budget.category.name}
                  description={budget.category.description}
                  spent={budget.spent}
                  limit={budget.limit}
                  remaining={budget.remaining}
                  percentage={budget.percentage}
                  progressLabel={budget.label}
                  status={budget.status}
                  isSetAside={budget.isSetAside}
                  average={getAverageSpending(transactions, budget.category.id, averageMonth)}
                  isNextMonth={isNextMonth}
                  monthKey={monthKey}
                  monthLabel={monthLabel}
                  onLimitChange={handleLimitChange}
                  onDelete={(categoryId) => deleteMonthlyBudget(categoryId, monthKey)}
                />
              ))
            ) : (
              <div className="rounded-3xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>

                <h3 className="mt-4 text-xl text-slate-950">
                  Aucun budget dans ce filtre
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Changez de filtre pour afficher les autres catégories.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {shouldShowBudgetForm && (
        <BudgetFormModal
          isSaving={isSaving}
          formValues={displayedBudgetFormValues}
          formError={budgetFormError}
          availableCategories={availableCategories}
          average={getAverageSpending(transactions, displayedBudgetFormValues.category, averageMonth)}
          onClose={closeBudgetForm}
          onChange={setBudgetFormValues}
          onSubmit={handleBudgetSubmit}
        />
      )}

      {isResetModalOpen && (
        <ConfirmActionModal
          eyebrow="Budgets du mois"
          title={`Supprimer les budgets de ${monthLabel} ?`}
          description="Les limites de ce mois seront supprimées. Les autres mois et vos transactions ne changent pas."
          confirmLabel="Supprimer"
          cancelLabel="Annuler"
          icon={<RotateCcw className="h-5 w-5" />}
          variant="warning"
          onCancel={() => setIsResetModalOpen(false)}
          onConfirm={confirmResetBudgets}
        />
      )}
    </div>
  )
}
