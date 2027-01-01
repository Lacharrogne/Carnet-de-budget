import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Plus,
  ReceiptText,
  Repeat2,
  Trash2,
  WalletCards,
} from 'lucide-react'
import Mipop from '../components/Mipop'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import SessionCostCard from '../components/recurring/SessionCostCard'
import { useFormDraft } from '../lib/useFormDraft'
import { useHolderFilter } from '../context/useHolderFilter'
import { readDismissedKeys, saveDismissedKeys } from '../lib/dismissedKeys'
import { filterByAccountHolder, filterTransactionsByHolder } from '../lib/holderFilter'
import { useSaving } from '../hooks/useSaving'
import { openAccounts } from '../lib/closedAccounts'
import { useBudgetData } from '../context/useBudgetData'
import {
  detectSubscriptions,
  type SubscriptionCandidate,
} from '../services/subscriptionDetectionService'
import type { RecurringPayment } from '../types/budget'
import { formatCurrency } from '../utils/formatCurrency'
import {
  type RecurringPaymentFormValues,
  RECURRING_DRAFT_KEY,
  recurringDraftHasContent,
  createRecurringPaymentId,
  getRecurringPaymentFormValues,
  defaultRecurringPaymentFormValues,
  normalizeFormValues,
  parseAmount,
  getDaysBeforePayment,
  getNextPaymentLabel,
} from '../components/recurring/recurringHelpers'
import { isMonthly, sumMonthlyShares, sumYearlyCosts } from '../lib/recurringFrequency'
import { readTiming } from '../lib/recurringForm'
import { toDateKey } from '../lib/recurringDue'
import { RecurringPaymentFormModal } from '../components/recurring/RecurringPaymentFormModal'
import { DuePayments } from '../components/recurring/DuePayments'
import { RecurringPaymentCard } from '../components/recurring/RecurringPaymentCard'
import { DetectedSubscriptions } from '../components/recurring/DetectedSubscriptions'
import StatCard from '../components/ui/StatCard'

function NoAccountWarning() {
  return (
    <section className="bg-amber-50 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className="p-3 text-amber-700 rounded-2xl border border-stone-200 bg-white">
            <WalletCards className="h-6 w-6" />
          </div>

          <div>
            <p className="text-sm font-semibold text-amber-700">
              Compte nécessaire
            </p>

            <h2 className="mt-1 text-xl text-amber-950">
              Créez d’abord un compte pour ajouter une charge fixe
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-800">
              Une charge fixe doit être liée à un compte pour savoir d’où sort
              l’argent chaque mois. Une fois votre premier compte créé, vous
              pourrez ajouter Netflix, loyer, assurance, forfaits et autres
              prélèvements récurrents.
            </p>
          </div>
        </div>

        <Link
          to="/comptes"
          className="pop-btn pop-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Créer un compte
        </Link>
      </div>
    </section>
  )
}

export default function RecurringPaymentsPage() {
  const { isSaving, save } = useSaving()
  const {
    accounts: allAccounts,
    transactions,
    recurringPayments: allRecurringPayments,
    addRecurringPayment,
    updateRecurringPayment,
    toggleRecurringPayment,
    deleteRecurringPayment,
  } = useBudgetData()
  const accounts = openAccounts(allAccounts)
  const { selectedHolder } = useHolderFilter()
  const recurringPayments = filterByAccountHolder(allRecurringPayments, allAccounts, selectedHolder)

  const [dismissedCandidateKeys, setDismissedCandidateKeys] = useState(readDismissedKeys)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formValues, setFormValues] = useState<RecurringPaymentFormValues>(
    defaultRecurringPaymentFormValues,
  )
  const [formError, setFormError] = useState('')
  const [paymentToEdit, setPaymentToEdit] =
    useState<RecurringPayment | null>(null)
  const [paymentToDelete, setPaymentToDelete] =
    useState<RecurringPayment | null>(null)
  const [showDraftNotice, setShowDraftNotice] = useState(false)

  const [searchParams, setSearchParams] = useSearchParams()
  const action = searchParams.get('action')
  const hasAccounts = accounts.length > 0
  const shouldShowForm = hasAccounts && (isFormOpen || action === 'new')
  const formAccounts = openAccounts(allAccounts, [paymentToEdit?.accountId])
  const displayedFormValues = normalizeFormValues(formValues, formAccounts, allRecurringPayments)

  const { clearDraft } = useFormDraft({
    key: RECURRING_DRAFT_KEY,
    values: formValues,
    isOpen: shouldShowForm,
    isEditing: Boolean(paymentToEdit),
    hasContent: recurringDraftHasContent,
    ready: hasAccounts,
    onRestore: (draft) => {
      // Un brouillon d'avant les fréquences n'a ni fréquence ni date.
      setFormValues(normalizeFormValues({ ...defaultRecurringPaymentFormValues, ...draft }, accounts, allRecurringPayments))
      setPaymentToEdit(null)
      setShowDraftNotice(true)
      setIsFormOpen(true)
    },
  })

  const discardDraft = () => {
    clearDraft()
    setShowDraftNotice(false)
    setFormValues(defaultRecurringPaymentFormValues)
    setFormError('')
  }

  const detectedCandidates = detectSubscriptions(
    filterTransactionsByHolder(transactions, allAccounts, selectedHolder),
    allRecurringPayments,
  ).filter((candidate) => !dismissedCandidateKeys.includes(candidate.key))

  async function handleAddCandidate(candidate: SubscriptionCandidate) {
    // Un refus est affiché par le carnet ; la proposition reste alors en place.
    await addRecurringPayment({
      id: createRecurringPaymentId(),
      title: candidate.title,
      amount: candidate.amount,
      category: candidate.category,
      accountId: candidate.accountId,
      dayOfMonth: candidate.dayOfMonth,
      isActive: true,
      type: 'expense',
    })
  }

  function dismissCandidate(key: string) {
    const keys = [...dismissedCandidateKeys, key]
    setDismissedCandidateKeys(keys)
    saveDismissedKeys(keys)
  }

  const activePayments = recurringPayments.filter((payment) => payment.isActive)
  const inactivePayments = recurringPayments.filter(
    (payment) => !payment.isActive,
  )

  const activeExpenses = activePayments.filter(
    (payment) => payment.type !== 'income',
  )
  const activeIncomes = activePayments.filter(
    (payment) => payment.type === 'income',
  )

  const monthlyTotal = sumMonthlyShares(activeExpenses)
  const monthlyIncomeTotal = sumMonthlyShares(activeIncomes)
  const yearlyTotal = sumYearlyCosts(activeExpenses)
  const hasSpreadCharge = activeExpenses.some((payment) => !isMonthly(payment))

  const nextPayment = [...activeExpenses].sort((firstPayment, secondPayment) => {
    return (
      getDaysBeforePayment(firstPayment, transactions) -
      getDaysBeforePayment(secondPayment, transactions)
    )
  })[0]

  const sortedRecurringPayments = [...recurringPayments].sort(
    (firstPayment, secondPayment) => {
      if (firstPayment.isActive !== secondPayment.isActive) {
        return firstPayment.isActive ? -1 : 1
      }

      return (
        getDaysBeforePayment(firstPayment, transactions) -
        getDaysBeforePayment(secondPayment, transactions)
      )
    },
  )

  function clearActionParam() {
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.delete('action')
    setSearchParams(nextSearchParams, { replace: true })
  }

  function openForm() {
    if (!hasAccounts) {
      setFormError('Créez d’abord un compte avant d’ajouter une charge fixe.')

      if (action === 'new') {
        clearActionParam()
      }

      return
    }

    setPaymentToEdit(null)
    setFormValues(defaultRecurringPaymentFormValues)
    setFormError('')
    setIsFormOpen(true)
  }

  function openEditForm(payment: RecurringPayment) {
    if (!hasAccounts) {
      setFormError('Créez d’abord un compte avant de modifier une charge fixe.')
      return
    }

    setPaymentToEdit(payment)
    setFormValues(getRecurringPaymentFormValues(payment, transactions))
    setFormError('')
    setIsFormOpen(true)

    if (action === 'new') {
      clearActionParam()
    }
  }

  function closeForm() {
    clearDraft()
    setShowDraftNotice(false)
    setIsFormOpen(false)
    setPaymentToEdit(null)
    setFormValues(defaultRecurringPaymentFormValues)
    setFormError('')

    if (action === 'new') {
      clearActionParam()
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const currentFormValues = normalizeFormValues(formValues, formAccounts, allRecurringPayments)
    const title = currentFormValues.title.trim()
    const amount = parseAmount(currentFormValues.amount)

    if (!hasAccounts) {
      setFormError('Créez d’abord un compte avant d’ajouter une charge fixe.')
      return
    }

    if (!title) {
      setFormError('Ajoutez un nom pour cette charge fixe.')
      return
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Ajoutez un montant valide, supérieur à 0.')
      return
    }

    const timing = readTiming({
      frequency: currentFormValues.frequency,
      dayOfMonth: Number(currentFormValues.dayOfMonth),
      nextDueDate: currentFormValues.nextDueDate,
      previous: paymentToEdit,
      shownDate: paymentToEdit ? getRecurringPaymentFormValues(paymentToEdit, transactions).nextDueDate : '',
      today: toDateKey(new Date()),
    })
    if (typeof timing === 'string') {
      setFormError(timing)
      return
    }

    if (!currentFormValues.accountId) {
      setFormError('Choisissez le compte associé à cette charge fixe.')
      return
    }

    const nextPayment: RecurringPayment = {
      id: paymentToEdit?.id ?? createRecurringPaymentId(),
      title,
      amount,
      ...timing,
      category: currentFormValues.category,
      accountId: currentFormValues.accountId,
      isActive: paymentToEdit?.isActive ?? true,
      type: currentFormValues.type,
    }

    const isSaved = await save(
      () => (paymentToEdit ? updateRecurringPayment(nextPayment) : addRecurringPayment(nextPayment)),
      setFormError,
    )
    if (!isSaved) return

    closeForm()
  }

  function confirmDeletePayment() {
    if (!paymentToDelete) {
      return
    }

    deleteRecurringPayment(paymentToDelete.id)
    setPaymentToDelete(null)
  }

  function getAccountName(accountId: string) {
    return (
      allAccounts.find((account) => account.id === accountId)?.name ??
      'Compte inconnu'
    )
  }

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden bg-amber-100 rounded-3xl shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="pop-eyebrow">
                Abonnements et charges fixes
              </p>

              <h1 className="pop-title mt-2">
                Anticipez vos charges fixes
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                Suivez vos abonnements, loyers, assurances et impôts, payés chaque
                mois ou une fois par an. Le jour venu, le carnet vous demande si c’est passé et
                note le mouvement pour vous.
              </p>
            </div>

            {hasAccounts ? (
              <button
                type="button"
                onClick={openForm}
                className="pop-btn pop-btn-primary"
              >
                <Plus className="h-4 w-4" />
                Nouvelle charge fixe
              </button>
            ) : (
              <Link
                to="/comptes"
                className="pop-btn pop-btn-primary"
              >
                <Plus className="h-4 w-4" />
                Créer un compte
              </Link>
            )}
          </div>
        </div>
      </section>

      {!hasAccounts && <NoAccountWarning />}

      <DuePayments payments={recurringPayments} />

      <section className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <StatCard
          title="Charges /mois"
          value={formatCurrency(monthlyTotal)}
          description={hasSpreadCharge ? 'Tout ramené à un mois' : 'Total mensuel à anticiper'}
          icon={<Repeat2 className="h-5 w-5" />}
          variant="rose"
        />

        <StatCard
          title="Revenus /mois"
          value={formatCurrency(monthlyIncomeTotal)}
          description="Salaire et revenus récurrents"
          icon={<WalletCards className="h-5 w-5" />}
          variant="emerald"
        />

        <StatCard
          title="Coût annuel"
          value={formatCurrency(yearlyTotal)}
          description="Total prélevé sur 12 mois"
          icon={<CalendarDays className="h-5 w-5" />}
          variant="amber"
        />

        <StatCard
          title="Suivis"
          value={String(activePayments.length)}
          description={`${inactivePayments.length} désactivé${
            inactivePayments.length > 1 ? 's' : ''
          }`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          variant="blue"
        />
      </section>

      {hasAccounts && (
        <DetectedSubscriptions
          candidates={detectedCandidates}
          getAccountName={getAccountName}
          onAdd={handleAddCandidate}
          onDismiss={dismissCandidate}
        />
      )}

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1fr]">
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                Prochaine échéance
              </p>

              <h2 className="mt-1 text-slate-950 text-2xl">
                À surveiller bientôt
              </h2>
            </div>

            <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
          </div>

          {nextPayment ? (
            <div className="mt-6 rounded-2xl bg-amber-50 p-5">
              <p className="text-sm font-semibold text-amber-700">
                {getNextPaymentLabel(nextPayment, transactions)}
              </p>

              <p className="mt-2 text-3xl font-black text-amber-950">
                {nextPayment.title}
              </p>

              <p className="mt-2 text-sm text-amber-800">
                Montant prévu&nbsp;:{' '}
                <span className="tabular">
                  {formatCurrency(nextPayment.amount)}
                </span>{' '}
                depuis «&nbsp;{getAccountName(nextPayment.accountId)}&nbsp;».
              </p>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <p className="text-3xl">☕</p>

              <h3 className="mt-4 text-xl text-slate-950">
                Rien de prévu
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Aucune charge fixe active pour le moment.
              </p>
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                Lecture rapide
              </p>

              <h2 className="mt-1 text-slate-950 text-2xl">
                Poids des charges fixes
              </h2>
            </div>

            <div className="rounded-2xl bg-rose-50 p-3 text-rose-700">
              <ReceiptText className="h-5 w-5" />
            </div>
          </div>

          <p className="mt-6 text-sm leading-6 text-slate-600">
            {hasSpreadCharge
              ? 'C’est la somme à garder de côté chaque mois, charges annuelles, semestrielles et trimestrielles comprises.'
              : 'Elles reviennent tous les mois : c’est la première somme à garder de côté.'}{' '}
            Le jour venu, confirmez le prélèvement et le mouvement est noté
            sur votre compte.
          </p>

          <div className="mt-5 rounded-2xl bg-rose-50 p-5">
            <p className="text-sm font-semibold text-rose-700">
              À prévoir chaque mois
            </p>

            <p className="tabular mt-2 text-3xl font-black text-rose-950">
              {formatCurrency(monthlyTotal)}
            </p>
          </div>
        </div>
      </section>

      <SessionCostCard recurringPayments={recurringPayments} />

      <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="pop-eyebrow">
              Liste des charges fixes
            </p>

            <h2 className="mt-1 text-slate-950 text-2xl">
              {recurringPayments.length} charge
              {recurringPayments.length > 1 ? 's' : ''} fixe
              {recurringPayments.length > 1 ? 's' : ''}
            </h2>
          </div>

          {hasAccounts ? (
            <button
              type="button"
              onClick={openForm}
              className="pop-btn pop-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          ) : (
            <Link
              to="/comptes"
              className="pop-btn pop-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Créer un compte
            </Link>
          )}
        </div>

        <div className="mt-6 space-y-4">
          {sortedRecurringPayments.length > 0 ? (
            sortedRecurringPayments.map((payment) => (
              <RecurringPaymentCard
                key={`${payment.id}-${payment.title}-${payment.amount}-${payment.dayOfMonth}-${payment.frequency}-${payment.firstDueDate}-${payment.category}-${payment.accountId}-${payment.isActive}`}
                payment={payment}
                transactions={transactions}
                accountName={getAccountName(payment.accountId)}
                onToggle={toggleRecurringPayment}
                onEditRequest={openEditForm}
                onDeleteRequest={setPaymentToDelete}
              />
            ))
          ) : (
            <div className="rounded-3xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              {hasAccounts ? (
                <Mipop nom="ticket" pose="idee" decoratif className="mx-auto h-36 w-auto sm:h-48" />
              ) : (
                <p className="text-3xl">🏦</p>
              )}

              <h3 className="mt-4 text-balance text-xl text-slate-950">
                {hasAccounts
                  ? 'Ajoutez vos abonnements pour voir leur coût sur un an'
                  : 'Aucun compte disponible'}
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                {hasAccounts
                  ? 'Loyer, assurance, téléphone : tout ce qui revient chaque mois ou chaque année a sa place ici.'
                  : 'Créez votre premier compte pour pouvoir enregistrer des abonnements et prélèvements.'}
              </p>
            </div>
          )}
        </div>
      </section>

      {shouldShowForm && (
        <RecurringPaymentFormModal
          isSaving={isSaving}
          formValues={displayedFormValues}
          formError={formError}
          accounts={formAccounts}
          payments={allRecurringPayments}
          isEditing={Boolean(paymentToEdit)}
          showDraftNotice={showDraftNotice}
          onDiscardDraft={discardDraft}
          onClose={closeForm}
          onChange={setFormValues}
          onSubmit={handleSubmit}
        />
      )}

      {paymentToDelete && (
        <ConfirmActionModal
          eyebrow="Suppression"
          title="Supprimer cette charge fixe ?"
          description={`Vous êtes sur le point de supprimer «\u00a0${paymentToDelete.title}\u00a0». Cette charge fixe sera définitivement supprimée.`}
          confirmLabel="Supprimer la charge fixe"
          cancelLabel="Annuler"
          icon={<Trash2 className="h-5 w-5" />}
          variant="danger"
          onCancel={() => setPaymentToDelete(null)}
          onConfirm={confirmDeletePayment}
        />
      )}
    </div>
  )
}
