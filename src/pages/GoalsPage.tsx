import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { useSearchParams } from 'react-router'
import {
  CheckCircle2,
  Coins,
  PiggyBank,
  Plus,
  RefreshCcw,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import { useFormDraft } from '../lib/useFormDraft'
import { clearFormDraft, loadFormDraft, saveFormDraft } from '../lib/formDraft'
import { useSaving } from '../hooks/useSaving'
import { useBudgetData } from '../context/useBudgetData'
import type { SavingGoal, SinkingFund } from '../types/budget'
import { formatCurrency } from '../utils/formatCurrency'
import { burstAtCenter, celebrate, crossedThreshold } from '../lib/playful'
import {
  type GoalFormValues,
  type SinkingFundFormValues,
  type SaveMoneyFormValues,
  type SaveMoneyTarget,
  GOAL_DRAFT_KEY,
  goalDraftHasContent,
  defaultGoalFormValues,
  SINKING_FUND_DRAFT_KEY,
  fundDraftHasContent,
  defaultSinkingFundFormValues,
  SAVE_MONEY_DRAFT_KEY,
  type SaveMoneyDraft,
  defaultSaveMoneyFormValues,
  createGoalId,
  createSinkingFundId,
  getGoalFormValues,
  getSinkingFundFormValues,
  parseAmount,
  getProgress,
  getRemainingAmount,
  getSaveMoneyTargetTitle,
  getSaveMoneyTargetEmoji,
  getSaveMoneyTargetCurrentAmount,
  getSaveMoneyTargetTargetAmount,
} from '../components/goals/goalsHelpers'
import { SaveMoneyModal } from '../components/goals/SaveMoneyModal'
import { GoalFormModal } from '../components/goals/GoalFormModal'
import { SinkingFundFormModal } from '../components/goals/SinkingFundFormModal'
import { GoalCard } from '../components/goals/GoalCard'
import { SinkingFundCard } from '../components/goals/SinkingFundCard'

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
  variant: 'emerald' | 'blue' | 'rose' | 'amber' | 'violet'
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
    <div className={`rounded-[1.75rem] border p-5 ${variants[variant]}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="tabular mt-3 text-3xl font-black tracking-tight">{value}</p>
          <p className="mt-2 text-sm opacity-90">{description}</p>
        </div>

        <div className={`rounded-2xl p-3 ${iconVariants[variant]}`}>
          {icon}
        </div>
      </div>
    </div>
  )
}

export default function GoalsPage() {
  const { isSaving, save } = useSaving()
  const {
    accounts,
    savingGoals,
    sinkingFunds,
    addSavingGoal,
    updateSavingGoal,
    saveMoneyToGoalFromAccount,
    deleteSavingGoal,
    addSinkingFund,
    updateSinkingFund,
    saveMoneyToSinkingFundFromAccount,
    deleteSinkingFund,
    resetGoals,
  } = useBudgetData()

  const [nowMs] = useState(() => Date.now())
  const [isGoalFormOpen, setIsGoalFormOpen] = useState(false)
  const [goalFormValues, setGoalFormValues] =
    useState<GoalFormValues>(defaultGoalFormValues)
  const [goalFormError, setGoalFormError] = useState('')
  const [goalToEdit, setGoalToEdit] = useState<SavingGoal | null>(null)
  const [showGoalDraftNotice, setShowGoalDraftNotice] = useState(false)

  const { clearDraft: clearGoalDraft } = useFormDraft({
    key: GOAL_DRAFT_KEY,
    values: goalFormValues,
    isOpen: isGoalFormOpen,
    isEditing: Boolean(goalToEdit),
    hasContent: goalDraftHasContent,
    onRestore: (draft) => {
      setGoalFormValues(draft)
      setGoalToEdit(null)
      setShowGoalDraftNotice(true)
      setIsGoalFormOpen(true)
    },
  })

  const discardGoalDraft = () => {
    clearGoalDraft()
    setShowGoalDraftNotice(false)
    setGoalFormValues(defaultGoalFormValues)
    setGoalFormError('')
  }
  const [goalToDelete, setGoalToDelete] = useState<SavingGoal | null>(null)

  const [isFundFormOpen, setIsFundFormOpen] = useState(false)
  const [fundFormValues, setFundFormValues] =
    useState<SinkingFundFormValues>(defaultSinkingFundFormValues)
  const [fundFormError, setFundFormError] = useState('')
  const [fundToEdit, setFundToEdit] = useState<SinkingFund | null>(null)
  const [fundToDelete, setFundToDelete] = useState<SinkingFund | null>(null)
  const [showFundDraftNotice, setShowFundDraftNotice] = useState(false)

  const { clearDraft: clearFundDraft } = useFormDraft({
    key: SINKING_FUND_DRAFT_KEY,
    values: fundFormValues,
    isOpen: isFundFormOpen,
    isEditing: Boolean(fundToEdit),
    hasContent: fundDraftHasContent,
    onRestore: (draft) => {
      setFundFormValues(draft)
      setFundToEdit(null)
      setShowFundDraftNotice(true)
      setIsFundFormOpen(true)
    },
  })

  const discardFundDraft = () => {
    clearFundDraft()
    setShowFundDraftNotice(false)
    setFundFormValues(defaultSinkingFundFormValues)
    setFundFormError('')
  }

  const [saveMoneyTarget, setSaveMoneyTarget] =
    useState<SaveMoneyTarget | null>(null)
  const [saveMoneyFormValues, setSaveMoneyFormValues] =
    useState<SaveMoneyFormValues>(defaultSaveMoneyFormValues)
  const [saveMoneyFormError, setSaveMoneyFormError] = useState('')
  const [showSaveMoneyDraftNotice, setShowSaveMoneyDraftNotice] =
    useState(false)
  const saveMoneyRestored = useRef(false)

  // Sauvegarde du brouillon de versement (contextuel : lié à l'objectif/fonds).
  useEffect(() => {
    if (!saveMoneyTarget || !saveMoneyFormValues.amount.trim()) return
    const draft: SaveMoneyDraft = {
      targetType: saveMoneyTarget.type,
      targetId:
        saveMoneyTarget.type === 'goal'
          ? saveMoneyTarget.goal.id
          : saveMoneyTarget.fund.id,
      accountId: saveMoneyFormValues.accountId,
      amount: saveMoneyFormValues.amount,
    }
    saveFormDraft(SAVE_MONEY_DRAFT_KEY, draft)
  }, [saveMoneyTarget, saveMoneyFormValues])

  // Restauration au retour : on rouvre le versement sur la bonne cible.
  useEffect(() => {
    if (saveMoneyRestored.current) return

    const draft = loadFormDraft<SaveMoneyDraft>(SAVE_MONEY_DRAFT_KEY)
    if (!draft) {
      saveMoneyRestored.current = true
      return
    }

    let target: SaveMoneyTarget | null = null
    if (draft.targetType === 'goal') {
      const goal = savingGoals.find((item) => item.id === draft.targetId)
      if (goal) target = { type: 'goal', goal }
    } else {
      const fund = sinkingFunds.find((item) => item.id === draft.targetId)
      if (fund) target = { type: 'fund', fund }
    }

    if (target) {
      saveMoneyRestored.current = true
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Restauration d'un brouillon : elle dépend de données chargées de façon asynchrone (comptes, dettes, objectifs), donc impossible en état initial. Protégée par une ref pour ne s'exécuter qu'une fois.
      setSaveMoneyTarget(target)
      setSaveMoneyFormValues({
        accountId: draft.accountId,
        amount: draft.amount,
      })
      setShowSaveMoneyDraftNotice(true)
    } else if (savingGoals.length > 0 || sinkingFunds.length > 0) {
      // La cible n'existe plus → brouillon obsolète.
      saveMoneyRestored.current = true
      clearFormDraft(SAVE_MONEY_DRAFT_KEY)
    }
  }, [savingGoals, sinkingFunds])

  const discardSaveMoneyDraft = () => {
    clearFormDraft(SAVE_MONEY_DRAFT_KEY)
    setShowSaveMoneyDraftNotice(false)
    setSaveMoneyFormValues(defaultSaveMoneyFormValues)
    setSaveMoneyFormError('')
  }

  const [searchParams, setSearchParams] = useSearchParams()
  const action = searchParams.get('action')
  const shouldShowGoalForm = isGoalFormOpen || action === 'new'

  const totalSavedInGoals = savingGoals.reduce(
    (total, goal) => total + goal.currentAmount,
    0,
  )

  const totalGoalTargets = savingGoals.reduce(
    (total, goal) => total + goal.targetAmount,
    0,
  )

  const totalSavedInFunds = sinkingFunds.reduce(
    (total, fund) => total + fund.currentAmount,
    0,
  )

  const totalFundTargets = sinkingFunds.reduce(
    (total, fund) => total + fund.targetAmount,
    0,
  )

  const totalMonthlyContributions = sinkingFunds.reduce(
    (total, fund) => total + fund.monthlyContribution,
    0,
  )

  const globalSaved = totalSavedInGoals + totalSavedInFunds
  const globalTarget = totalGoalTargets + totalFundTargets
  const globalProgress = getProgress(globalSaved, globalTarget)

  const completedGoals = savingGoals.filter(
    (goal) => goal.currentAmount >= goal.targetAmount,
  ).length

  function clearActionParam() {
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.delete('action')
    setSearchParams(nextSearchParams, { replace: true })
  }

  function getDefaultAccountId() {
    return accounts[0]?.id ?? ''
  }

  function openGoalForm() {
    setGoalToEdit(null)
    setGoalFormValues(defaultGoalFormValues)
    setGoalFormError('')
    setIsGoalFormOpen(true)
  }

  function openEditGoalForm(goal: SavingGoal) {
    setGoalToEdit(goal)
    setGoalFormValues(getGoalFormValues(goal))
    setGoalFormError('')
    setIsGoalFormOpen(true)

    if (action === 'new') {
      clearActionParam()
    }
  }

  function closeGoalForm() {
    clearGoalDraft()
    setShowGoalDraftNotice(false)
    setIsGoalFormOpen(false)
    setGoalToEdit(null)
    setGoalFormValues(defaultGoalFormValues)
    setGoalFormError('')

    if (action === 'new') {
      clearActionParam()
    }
  }

  function openFundForm() {
    setFundToEdit(null)
    setFundFormValues(defaultSinkingFundFormValues)
    setFundFormError('')
    setIsFundFormOpen(true)

    if (action === 'new') {
      clearActionParam()
    }
  }

  function openEditFundForm(fund: SinkingFund) {
    setFundToEdit(fund)
    setFundFormValues(getSinkingFundFormValues(fund))
    setFundFormError('')
    setIsFundFormOpen(true)

    if (action === 'new') {
      clearActionParam()
    }
  }

  function closeFundForm() {
    clearFundDraft()
    setShowFundDraftNotice(false)
    setIsFundFormOpen(false)
    setFundToEdit(null)
    setFundFormValues(defaultSinkingFundFormValues)
    setFundFormError('')
  }

  function openSaveMoneyForGoal(goal: SavingGoal) {
    setSaveMoneyTarget({
      type: 'goal',
      goal,
    })

    setSaveMoneyFormValues({
      accountId: getDefaultAccountId(),
      amount: '',
    })

    setSaveMoneyFormError('')
  }

  function openSaveMoneyForFund(fund: SinkingFund) {
    setSaveMoneyTarget({
      type: 'fund',
      fund,
    })

    setSaveMoneyFormValues({
      accountId: getDefaultAccountId(),
      amount:
        fund.monthlyContribution > 0 ? String(fund.monthlyContribution) : '',
    })

    setSaveMoneyFormError('')
  }

  function closeSaveMoneyModal() {
    clearFormDraft(SAVE_MONEY_DRAFT_KEY)
    setShowSaveMoneyDraftNotice(false)
    setSaveMoneyTarget(null)
    setSaveMoneyFormValues(defaultSaveMoneyFormValues)
    setSaveMoneyFormError('')
  }

  async function handleSaveMoneySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!saveMoneyTarget) {
      return
    }

    const amount = parseAmount(saveMoneyFormValues.amount)
    const currentAmount = getSaveMoneyTargetCurrentAmount(saveMoneyTarget)
    const targetAmount = getSaveMoneyTargetTargetAmount(saveMoneyTarget)
    const remainingAmount = getRemainingAmount(currentAmount, targetAmount)

    if (accounts.length === 0) {
      setSaveMoneyFormError(
        'Créez d’abord un compte pour pouvoir mettre de côté.',
      )
      return
    }

    if (!saveMoneyFormValues.accountId) {
      setSaveMoneyFormError('Choisissez le compte source.')
      return
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setSaveMoneyFormError('Ajoutez un montant supérieur à 0 €.')
      return
    }

    if (remainingAmount <= 0) {
      setSaveMoneyFormError('Cet objectif est déjà complété.')
      return
    }

    const { accountId } = saveMoneyFormValues
    const isSaved = await save(
      () =>
        saveMoneyTarget.type === 'goal'
          ? saveMoneyToGoalFromAccount(saveMoneyTarget.goal.id, accountId, amount)
          : saveMoneyToSinkingFundFromAccount(saveMoneyTarget.fund.id, accountId, amount),
      setSaveMoneyFormError,
    )
    if (!isSaved) return

    if (crossedThreshold(currentAmount, currentAmount + amount, targetAmount)) {
      // L'objectif vient d'être complété : Chloé le fête.
      const emoji = getSaveMoneyTargetEmoji(saveMoneyTarget)
      celebrate({
        title: 'Objectif atteint !',
        message: `${emoji ? `${emoji} ` : ''}« ${getSaveMoneyTargetTitle(saveMoneyTarget)} » est complet. Bravo !`,
        emojis: ['🐷', '🪙', '🎉', '💚'],
      })
    } else {
      burstAtCenter(['🐷', '🪙', '✨'])
    }
    closeSaveMoneyModal()
  }

  async function handleGoalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const title = goalFormValues.title.trim()
    const emoji = goalFormValues.emoji.trim() || '🎯'
    const targetAmount = parseAmount(goalFormValues.targetAmount)
    const currentAmount = parseAmount(goalFormValues.currentAmount)

    if (!title) {
      setGoalFormError('Ajoutez un titre à votre objectif.')
      return
    }

    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      setGoalFormError('Ajoutez un montant cible supérieur à 0.')
      return
    }

    if (!Number.isFinite(currentAmount)) {
      setGoalFormError('Le montant déjà mis de côté doit être un nombre valide.')
      return
    }

    if (currentAmount < 0 || currentAmount > targetAmount) {
      setGoalFormError(
        'Le montant déjà mis de côté doit être compris entre 0 et le montant cible.',
      )
      return
    }

    const nextGoal: SavingGoal = {
      id: goalToEdit?.id ?? createGoalId(),
      title,
      emoji,
      targetAmount,
      currentAmount,
      deadline: goalFormValues.deadline || undefined,
    }

    const isSaved = await save(
      () => (goalToEdit ? updateSavingGoal(nextGoal) : addSavingGoal(nextGoal)),
      setGoalFormError,
    )
    if (!isSaved) return

    closeGoalForm()
  }

  async function handleFundSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const title = fundFormValues.title.trim()
    const emoji = fundFormValues.emoji.trim() || '🐖'
    const targetAmount = parseAmount(fundFormValues.targetAmount)
    const currentAmount = parseAmount(fundFormValues.currentAmount)
    const monthlyContribution = parseAmount(fundFormValues.monthlyContribution)

    if (!title) {
      setFundFormError('Ajoutez un titre à votre fonds.')
      return
    }

    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      setFundFormError('Ajoutez un montant cible supérieur à 0.')
      return
    }

    if (!Number.isFinite(currentAmount)) {
      setFundFormError('Le montant déjà mis de côté doit être un nombre valide.')
      return
    }

    if (currentAmount < 0 || currentAmount > targetAmount) {
      setFundFormError(
        'Le montant déjà mis de côté doit être compris entre 0 et le montant cible.',
      )
      return
    }

    if (!Number.isFinite(monthlyContribution) || monthlyContribution <= 0) {
      setFundFormError('Ajoutez une mensualité prévue supérieure à 0.')
      return
    }

    const nextFund: SinkingFund = {
      id: fundToEdit?.id ?? createSinkingFundId(),
      title,
      emoji,
      targetAmount,
      currentAmount,
      monthlyContribution,
    }

    const isSaved = await save(
      () => (fundToEdit ? updateSinkingFund(nextFund) : addSinkingFund(nextFund)),
      setFundFormError,
    )
    if (!isSaved) return

    closeFundForm()
  }

  function handleResetGoals() {
    resetGoals()
    setGoalFormValues(defaultGoalFormValues)
    setGoalFormError('')
    setGoalToEdit(null)
    setIsGoalFormOpen(false)
    setFundFormValues(defaultSinkingFundFormValues)
    setFundFormError('')
    setFundToEdit(null)
    setIsFundFormOpen(false)
    closeSaveMoneyModal()

    if (action === 'new') {
      clearActionParam()
    }
  }

  function confirmDeleteGoal() {
    if (!goalToDelete) {
      return
    }

    deleteSavingGoal(goalToDelete.id)
    setGoalToDelete(null)
  }

  function confirmDeleteFund() {
    if (!fundToDelete) {
      return
    }

    deleteSinkingFund(fundToDelete.id)
    setFundToDelete(null)
  }

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden rounded-[1.75rem] border border-fuchsia-200 bg-fuchsia-100 shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                Objectifs et épargne
              </p>

              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-950 md:text-[2.4rem] md:leading-[1.1]">
                Donnez un but à votre argent
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                Suivez vos projets, vos fonds d’amortissement et votre
                progression. Quand vous mettez de côté, l’argent sort maintenant
                d’un vrai compte et crée une transaction d’épargne.
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetGoals}
              className="flex w-fit items-center gap-2 rounded-full bg-stone-100 px-5 py-3 text-sm font-bold text-slate-600 shadow-md transition hover:-translate-y-0.5 hover:bg-stone-200"
            >
              <RefreshCcw className="h-4 w-4" />
              Réinitialiser
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <PageStatCard
          title="Total mis de côté"
          value={formatCurrency(globalSaved)}
          description="Objectifs + fonds d’amortissement"
          icon={<WalletCards className="h-5 w-5" />}
          variant="emerald"
        />

        <PageStatCard
          title="Objectif global"
          value={formatCurrency(globalTarget)}
          description="Montant total visé"
          icon={<Target className="h-5 w-5" />}
          variant="violet"
        />

        <PageStatCard
          title="Progression"
          value={`${globalProgress}\u00a0%`}
          description="Avancement général"
          icon={<TrendingUp className="h-5 w-5" />}
          variant="blue"
        />

        <PageStatCard
          title="Mensualités prévues"
          value={formatCurrency(totalMonthlyContributions)}
          description="À mettre de côté chaque mois"
          icon={<Coins className="h-5 w-5" />}
          variant="amber"
        />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Vue globale
              </p>

              <h2 className="mt-1 text-2xl font-black text-slate-950">
                Épargne réalisée à {globalProgress}&nbsp;%
              </h2>
            </div>

            <div className="rounded-2xl bg-violet-50 p-3 text-violet-700">
              <PiggyBank className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-6 h-5 overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-violet-500"
              style={{ width: `${globalProgress}%` }}
            />
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-600">
            Vous avez déjà mis de côté{' '}
            <span className="tabular font-bold text-slate-950">
              {formatCurrency(globalSaved)}
            </span>{' '}
            sur un objectif total de{' '}
            <span className="tabular font-bold text-slate-950">
              {formatCurrency(globalTarget)}
            </span>
            .
          </p>
        </div>

        <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Défi du mois
              </p>

              <h2 className="mt-1 text-2xl font-black text-slate-950">
                Mode anti-dépense inutile
              </h2>
            </div>

            <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-600">
            Objectif simple : mettre de côté au moins{' '}
            <span className="font-bold text-slate-950">100 €</span> ce mois-ci
            en réduisant les petites dépenses non prévues.
          </p>

          <div className="mt-5 rounded-3xl bg-emerald-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-bold text-emerald-800">
                Objectifs terminés
              </p>

              <p className="text-lg font-black text-emerald-950">
                {completedGoals} / {savingGoals.length}
              </p>
            </div>

            <div className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Chaque objectif atteint débloquera plus tard un badge.
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold text-emerald-700">
              Objectifs d’épargne
            </p>

            <h2 className="mt-1 text-2xl font-black text-slate-950">
              Vos projets importants
            </h2>
          </div>

          <button
            type="button"
            onClick={openGoalForm}
            className="flex w-fit items-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Nouvel objectif
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4">
          {savingGoals.length > 0 ? (
            savingGoals.map((goal) => (
              <GoalCard
                key={`${goal.id}-${goal.title}-${goal.currentAmount}-${goal.targetAmount}-${goal.deadline}`}
                goal={goal}
                nowMs={nowMs}
                onSaveRequest={openSaveMoneyForGoal}
                onEditRequest={openEditGoalForm}
                onDeleteRequest={setGoalToDelete}
              />
            ))
          ) : (
            <div className="rounded-[2rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <p className="text-3xl">🎯</p>

              <h3 className="mt-4 text-xl font-black text-slate-950">
                Aucun objectif
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Ajoutez un objectif pour suivre vos projets importants.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold text-emerald-700">
              Fonds d’amortissement
            </p>

            <h2 className="mt-1 text-2xl font-black text-slate-950">
              Prévoir les grosses dépenses
            </h2>
          </div>

          <button
            type="button"
            onClick={openFundForm}
            className="flex w-fit items-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Nouveau fonds
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4">
          {sinkingFunds.length > 0 ? (
            sinkingFunds.map((fund) => (
              <SinkingFundCard
                key={`${fund.id}-${fund.title}-${fund.currentAmount}-${fund.targetAmount}-${fund.monthlyContribution}`}
                fund={fund}
                onSaveRequest={openSaveMoneyForFund}
                onEditRequest={openEditFundForm}
                onDeleteRequest={setFundToDelete}
              />
            ))
          ) : (
            <div className="rounded-[2rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <p className="text-3xl">🐖</p>

              <h3 className="mt-4 text-xl font-black text-slate-950">
                Aucun fonds d’amortissement
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Ajoutez un fonds pour anticiper une grosse dépense future.
              </p>
            </div>
          )}
        </div>
      </section>

      {shouldShowGoalForm && (
        <GoalFormModal
          isSaving={isSaving}
          formValues={goalFormValues}
          formError={goalFormError}
          isEditing={Boolean(goalToEdit)}
          showDraftNotice={showGoalDraftNotice}
          onDiscardDraft={discardGoalDraft}
          onClose={closeGoalForm}
          onChange={setGoalFormValues}
          onSubmit={handleGoalSubmit}
        />
      )}

      {isFundFormOpen && (
        <SinkingFundFormModal
          isSaving={isSaving}
          formValues={fundFormValues}
          formError={fundFormError}
          isEditing={Boolean(fundToEdit)}
          showDraftNotice={showFundDraftNotice}
          onDiscardDraft={discardFundDraft}
          onClose={closeFundForm}
          onChange={setFundFormValues}
          onSubmit={handleFundSubmit}
        />
      )}

      {saveMoneyTarget && (
        <SaveMoneyModal
          isSaving={isSaving}
          target={saveMoneyTarget}
          accounts={accounts}
          formValues={saveMoneyFormValues}
          formError={saveMoneyFormError}
          showDraftNotice={showSaveMoneyDraftNotice}
          onDiscardDraft={discardSaveMoneyDraft}
          onClose={closeSaveMoneyModal}
          onChange={setSaveMoneyFormValues}
          onSubmit={handleSaveMoneySubmit}
        />
      )}

      {goalToDelete && (
        <ConfirmActionModal
          eyebrow="Suppression"
          title="Supprimer cet objectif ?"
          description={`Vous êtes sur le point de supprimer "${goalToDelete.title}". Cet objectif sera retiré du suivi actuel.`}
          confirmLabel="Supprimer l’objectif"
          cancelLabel="Annuler"
          icon={<Trash2 className="h-5 w-5" />}
          variant="danger"
          onCancel={() => setGoalToDelete(null)}
          onConfirm={confirmDeleteGoal}
        />
      )}

      {fundToDelete && (
        <ConfirmActionModal
          eyebrow="Suppression"
          title="Supprimer ce fonds ?"
          description={`Vous êtes sur le point de supprimer "${fundToDelete.title}". Ce fonds d’amortissement sera retiré du suivi actuel.`}
          confirmLabel="Supprimer le fonds"
          cancelLabel="Annuler"
          icon={<Trash2 className="h-5 w-5" />}
          variant="danger"
          onCancel={() => setFundToDelete(null)}
          onConfirm={confirmDeleteFund}
        />
      )}
    </div>
  )
}
