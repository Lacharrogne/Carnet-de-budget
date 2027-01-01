import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { useSearchParams } from 'react-router'
import {
  Coins,
  PiggyBank,
  Plus,
  Target,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import Mipop from '../components/Mipop'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import { useFormDraft } from '../lib/useFormDraft'
import { clearFormDraft, loadFormDraft, saveFormDraft } from '../lib/formDraft'
import { useSaving } from '../hooks/useSaving'
import { floorProblem, withinAccount } from '../lib/accountFloor'
import { amountText, cents } from '../lib/amounts'
import { getSavingSources, totalOf } from '../lib/savings'
import { chooseAccounts } from '../lib/accountChoice'
import { openAccounts } from '../lib/closedAccounts'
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
  getMonthlyPlan,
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
import { ReleaseSavingsModal } from '../components/goals/ReleaseSavingsModal'
import StatCard from '../components/ui/StatCard'

const itemOf = (target: SaveMoneyTarget) => (target.type === 'goal' ? target.goal : target.fund)

export default function GoalsPage() {
  const { isSaving, save } = useSaving()
  const {
    accounts: allAccounts,
    savingGoals,
    sinkingFunds,
    addSavingGoal,
    updateSavingGoal,
    saveMoneyToGoalFromAccount,
    addSinkingFund,
    updateSinkingFund,
    saveMoneyToSinkingFundFromAccount,
    transactions,
    releaseSavings,
  } = useBudgetData()
  const accounts = openAccounts(allAccounts)

  const [nowMs] = useState(() => Date.now())
  const [isGoalFormOpen, setIsGoalFormOpen] = useState(false)
  const [goalFormValues, setGoalFormValues] =
    useState<GoalFormValues>(defaultGoalFormValues)
  const [goalFormError, setGoalFormError] = useState('')
  const [goalToEdit, setGoalToEdit] = useState<SavingGoal | null>(null)
  const [showGoalDraftNotice, setShowGoalDraftNotice] = useState(false)

  const [searchParams, setSearchParams] = useSearchParams()

  const { clearDraft: clearGoalDraft } = useFormDraft({
    key: GOAL_DRAFT_KEY,
    values: goalFormValues,
    isOpen: isGoalFormOpen || searchParams.get('action') === 'new',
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
  /** Fenêtre « que devient cet argent » : pour supprimer, ou une fois l'objectif atteint. */
  const [released, setReleased] = useState<{ target: SaveMoneyTarget; isDeleting: boolean } | null>(null)
  const [isOverdraftAsked, setIsOverdraftAsked] = useState(false)

  const [isFundFormOpen, setIsFundFormOpen] = useState(false)
  const [fundFormValues, setFundFormValues] =
    useState<SinkingFundFormValues>(defaultSinkingFundFormValues)
  const [fundFormError, setFundFormError] = useState('')
  const [fundToEdit, setFundToEdit] = useState<SinkingFund | null>(null)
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

  const monthlyPlan = getMonthlyPlan(savingGoals, sinkingFunds, nowMs)

  const globalSaved = totalSavedInGoals + totalSavedInFunds
  const globalTarget = totalGoalTargets + totalFundTargets
  const globalProgress = getProgress(globalSaved, globalTarget)

  function clearActionParam() {
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.delete('action')
    setSearchParams(nextSearchParams, { replace: true })
  }

  function getDefaultAccountId() {
    return chooseAccounts('saving', accounts, { transactions }).accountId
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
      amount: withinAccount(
        accounts.find((account) => account.id === getDefaultAccountId()),
        fund.monthlyContribution > 0 ? amountText(fund.monthlyContribution) : '',
      ),
    })

    setSaveMoneyFormError('')
  }

  const sourceAccount = accounts.find((account) => account.id === saveMoneyFormValues.accountId)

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
      setSaveMoneyFormError('Ajoutez un montant valide, supérieur à 0.')
      return
    }

    if (remainingAmount <= 0) {
      setSaveMoneyFormError('Cet objectif est déjà complété.')
      return
    }

    const problem = sourceAccount ? floorProblem([sourceAccount], [{ accountId: sourceAccount.id, amount: -amount }]) : ''
    if (problem) {
      setSaveMoneyFormError(problem)
      return
    }

    setSaveMoneyFormError('')
    if (sourceAccount && cents(sourceAccount.balance - amount) < 0) {
      setIsOverdraftAsked(true)
      return
    }

    await saveMoney()
  }

  async function saveMoney() {
    if (!saveMoneyTarget) return
    const amount = parseAmount(saveMoneyFormValues.amount)
    const currentAmount = getSaveMoneyTargetCurrentAmount(saveMoneyTarget)
    const targetAmount = getSaveMoneyTargetTargetAmount(saveMoneyTarget)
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

    const fromAccounts = goalToEdit ? totalOf(getSavingSources(goalToEdit, transactions)) : 0
    if (currentAmount < fromAccounts) {
      setGoalFormError(
        `${formatCurrency(fromAccounts)} viennent de vos comptes : pour en reprendre, supprimez la mise de côté dans Transactions.`,
      )
      return
    }

    if (currentAmount < 0 || currentAmount > Math.max(targetAmount, fromAccounts)) {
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
      setFundFormError('Ajoutez un titre à cette dépense.')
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

    const fromAccounts = fundToEdit ? totalOf(getSavingSources(fundToEdit, transactions)) : 0
    if (currentAmount < fromAccounts) {
      setFundFormError(
        `${formatCurrency(fromAccounts)} viennent de vos comptes : pour en reprendre, supprimez la mise de côté dans Transactions.`,
      )
      return
    }

    if (currentAmount < 0 || currentAmount > Math.max(targetAmount, fromAccounts)) {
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

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden bg-fuchsia-100 rounded-3xl shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="pop-eyebrow">
                Objectifs et épargne
              </p>

              <h1 className="pop-title mt-2">
                Donnez un but à votre argent
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                Suivez vos projets et vos grosses dépenses à prévoir. Quand vous mettez de côté, l’argent sort
                d’un vrai compte et crée une transaction d’épargne.
              </p>
            </div>
          </div>
        </div>
      </section>

      {(savingGoals.length > 0 || sinkingFunds.length > 0) && (
        <>
          <section className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
            <StatCard
              title="Total mis de côté"
              value={formatCurrency(globalSaved)}
              description="Objectifs et dépenses à prévoir"
              icon={<WalletCards className="h-5 w-5" />}
              variant="emerald"
            />

            <StatCard
              title="Objectif global"
              value={formatCurrency(globalTarget)}
              description="Montant total visé"
              icon={<Target className="h-5 w-5" />}
              variant="violet"
            />

            <StatCard
              title="Progression"
              value={`${globalProgress}\u00a0%`}
              description="Avancement général"
              icon={<TrendingUp className="h-5 w-5" />}
              variant="blue"
            />

            <StatCard
              title="Mensualités prévues"
              value={formatCurrency(monthlyPlan)}
              description="Dépenses à prévoir et objectifs avec une date"
              icon={<Coins className="h-5 w-5" />}
              variant="amber"
            />
          </section>

          <section>
            <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="pop-eyebrow">
                    Vue globale
                  </p>

                  <h2 className="mt-1 text-slate-950 text-2xl">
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
          </section>
        </>
      )}

      <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="pop-eyebrow">
              Objectifs d’épargne
            </p>

            <h2 className="mt-1 text-slate-950 text-2xl">
              Vos projets importants
            </h2>
          </div>

          <button
            type="button"
            onClick={openGoalForm}
            className="pop-btn pop-btn-primary"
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
                onUseRequest={(item) => setReleased({ target: { type: 'goal', goal: item }, isDeleting: false })}
                onDeleteRequest={(item) => setReleased({ target: { type: 'goal', goal: item }, isDeleting: true })}
              />
            ))
          ) : (
            <div className="rounded-3xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <Mipop nom="radis" pose="base" decoratif className="mx-auto h-36 w-auto sm:h-48" />

              <h3 className="mt-4 text-xl text-slate-950">
                Un projet en tête&nbsp;? Commencez par un petit montant
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Ajoutez un objectif pour suivre vos projets importants.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="pop-eyebrow">
              Mettre un peu de côté chaque mois
            </p>

            <h2 className="mt-1 text-slate-950 text-2xl">
              Grosses dépenses à prévoir
            </h2>
          </div>

          <button
            type="button"
            onClick={openFundForm}
            className="pop-btn pop-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Prévoir une dépense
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
                onUseRequest={(item) => setReleased({ target: { type: 'fund', fund: item }, isDeleting: false })}
                onDeleteRequest={(item) => setReleased({ target: { type: 'fund', fund: item }, isDeleting: true })}
              />
            ))
          ) : (
            <div className="rounded-3xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <p className="text-3xl">🐖</p>

              <h3 className="mt-4 text-xl text-slate-950">
                Aucune dépense à prévoir
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Entretien de la voiture, impôts, vacances&nbsp;: ajoutez une grosse
                dépense pour la préparer mois après mois.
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

      {released && (
        <ReleaseSavingsModal
          target={released.target}
          isDeleting={released.isDeleting}
          sources={getSavingSources(itemOf(released.target), transactions)}
          accounts={allAccounts}
          onClose={() => setReleased(null)}
          onConfirm={(amount, choice) =>
            releaseSavings(released.target.type, itemOf(released.target).id, {
              amount,
              choice,
              isDeleted: released.isDeleting,
            })
          }
        />
      )}

      {isOverdraftAsked && sourceAccount && (
        <ConfirmActionModal
          eyebrow="Découvert"
          title={`Passer ${sourceAccount.name} à découvert\u00a0?`}
          description={`Après cette mise de côté, son solde sera de ${formatCurrency(
            cents(sourceAccount.balance - parseAmount(saveMoneyFormValues.amount)),
          )}.`}
          confirmLabel="Mettre de côté quand même"
          cancelLabel="Changer le montant"
          variant="warning"
          onCancel={() => setIsOverdraftAsked(false)}
          onConfirm={() => {
            setIsOverdraftAsked(false)
            void saveMoney()
          }}
        />
      )}
    </div>
  )
}
