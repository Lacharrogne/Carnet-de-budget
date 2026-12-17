import { useState, type FormEvent, type ReactNode } from 'react'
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
import BudgetErrorBanner from '../components/ui/BudgetErrorBanner'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import SessionCostCard from '../components/recurring/SessionCostCard'
import { useFormDraft } from '../lib/useFormDraft'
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
  getDefaultFormValues,
  normalizeFormValues,
  parseAmount,
  getDaysBeforePayment,
  getNextPaymentLabel,
} from '../components/recurring/recurringHelpers'
import { RecurringPaymentFormModal } from '../components/recurring/RecurringPaymentFormModal'
import { RecurringPaymentCard } from '../components/recurring/RecurringPaymentCard'
import { DetectedSubscriptions } from '../components/recurring/DetectedSubscriptions'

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
  variant: 'emerald' | 'blue' | 'rose' | 'amber'
}) {
  const variants = {
    emerald: 'border-slate-900 bg-emerald-100 text-emerald-900 shadow-md',
    blue: 'border-slate-900 bg-blue-100 text-blue-900 shadow-md',
    rose: 'border-slate-900 bg-rose-100 text-rose-900 shadow-md',
    amber: 'border-slate-900 bg-amber-100 text-amber-900 shadow-md',
  }

  const iconVariants = {
    emerald: 'bg-emerald-100 text-emerald-700',
    blue: 'bg-blue-100 text-blue-700',
    rose: 'bg-rose-100 text-rose-700',
    amber: 'bg-amber-100 text-amber-700',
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

function NoAccountWarning() {
  return (
    <section className="rounded-[2rem] border border-amber-100 bg-amber-50 p-5 shadow-sm">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className="rounded-2xl bg-white p-3 text-amber-700 shadow-sm">
            <WalletCards className="h-6 w-6" />
          </div>

          <div>
            <p className="text-sm font-semibold text-amber-700">
              Compte nécessaire
            </p>

            <h2 className="mt-1 text-xl font-black text-amber-950">
              Créez d’abord un compte pour ajouter une charge fixe
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-800/80">
              Une charge fixe doit être liée à un compte pour savoir d’où sort
              l’argent chaque mois. Une fois votre premier compte créé, vous
              pourrez ajouter Netflix, loyer, assurance, forfaits et autres
              prélèvements récurrents.
            </p>
          </div>
        </div>

        <Link
          to="/comptes"
          className="flex w-fit items-center justify-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-black text-slate-900 shadow-sm transition hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          Créer un compte
        </Link>
      </div>
    </section>
  )
}

export default function RecurringPaymentsPage() {
  const {
    accounts,
    transactions,
    recurringPayments,
    addRecurringPayment,
    updateRecurringPayment,
    toggleRecurringPayment,
    deleteRecurringPayment,
    budgetError,
    clearBudgetError,
  } = useBudgetData()

  const [dismissedCandidateKeys, setDismissedCandidateKeys] = useState<
    string[]
  >([])
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formValues, setFormValues] = useState<RecurringPaymentFormValues>(() =>
    getDefaultFormValues(accounts),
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
  const displayedFormValues = normalizeFormValues(formValues, accounts)

  const { clearDraft } = useFormDraft({
    key: RECURRING_DRAFT_KEY,
    values: formValues,
    isOpen: isFormOpen,
    isEditing: Boolean(paymentToEdit),
    hasContent: recurringDraftHasContent,
    ready: hasAccounts,
    onRestore: (draft) => {
      setFormValues(normalizeFormValues(draft, accounts))
      setPaymentToEdit(null)
      setShowDraftNotice(true)
      setIsFormOpen(true)
    },
  })

  const discardDraft = () => {
    clearDraft()
    setShowDraftNotice(false)
    setFormValues(getDefaultFormValues(accounts))
    setFormError('')
  }

  const detectedCandidates = detectSubscriptions(
    transactions,
    recurringPayments,
  ).filter((candidate) => !dismissedCandidateKeys.includes(candidate.key))

  function handleAddCandidate(candidate: SubscriptionCandidate) {
    addRecurringPayment({
      id: createRecurringPaymentId(),
      title: candidate.title,
      amount: candidate.amount,
      category: candidate.category,
      accountId: candidate.accountId,
      dayOfMonth: candidate.dayOfMonth,
      isActive: true,
      type: 'expense',
    })

    setDismissedCandidateKeys((keys) => [...keys, candidate.key])
  }

  function dismissCandidate(key: string) {
    setDismissedCandidateKeys((keys) => [...keys, key])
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

  const monthlyTotal = activeExpenses.reduce((total, payment) => {
    return total + payment.amount
  }, 0)

  const monthlyIncomeTotal = activeIncomes.reduce((total, payment) => {
    return total + payment.amount
  }, 0)

  const yearlyTotal = monthlyTotal * 12

  const nextPayment = [...activeExpenses].sort((firstPayment, secondPayment) => {
    return (
      getDaysBeforePayment(firstPayment.dayOfMonth) -
      getDaysBeforePayment(secondPayment.dayOfMonth)
    )
  })[0]

  const sortedRecurringPayments = [...recurringPayments].sort(
    (firstPayment, secondPayment) => {
      if (firstPayment.isActive !== secondPayment.isActive) {
        return firstPayment.isActive ? -1 : 1
      }

      return (
        getDaysBeforePayment(firstPayment.dayOfMonth) -
        getDaysBeforePayment(secondPayment.dayOfMonth)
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
    setFormValues(getDefaultFormValues(accounts))
    setFormError('')
    setIsFormOpen(true)
  }

  function openEditForm(payment: RecurringPayment) {
    if (!hasAccounts) {
      setFormError('Créez d’abord un compte avant de modifier une charge fixe.')
      return
    }

    setPaymentToEdit(payment)
    setFormValues(getRecurringPaymentFormValues(payment))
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
    setFormValues(getDefaultFormValues(accounts))
    setFormError('')

    if (action === 'new') {
      clearActionParam()
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const currentFormValues = normalizeFormValues(formValues, accounts)
    const title = currentFormValues.title.trim()
    const amount = parseAmount(currentFormValues.amount)
    const dayOfMonth = Number(currentFormValues.dayOfMonth)

    if (!hasAccounts) {
      setFormError('Créez d’abord un compte avant d’ajouter une charge fixe.')
      return
    }

    if (!title) {
      setFormError('Ajoutez un nom pour cette charge fixe.')
      return
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Ajoutez un montant supérieur à 0 €.')
      return
    }

    if (
      !Number.isInteger(dayOfMonth) ||
      dayOfMonth < 1 ||
      dayOfMonth > 31
    ) {
      setFormError('Le jour du mois doit être compris entre 1 et 31.')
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
      dayOfMonth,
      category: currentFormValues.category,
      accountId: currentFormValues.accountId,
      isActive: paymentToEdit?.isActive ?? true,
      type: currentFormValues.type,
    }

    if (paymentToEdit) {
      updateRecurringPayment(nextPayment)
    } else {
      addRecurringPayment(nextPayment)
    }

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
      accounts.find((account) => account.id === accountId)?.name ??
      'Compte inconnu'
    )
  }

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden rounded-[1.75rem] border border-amber-200 bg-amber-100 shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-rose-200/40 blur-3xl" />
          <div className="absolute bottom-0 right-24 h-32 w-32 rounded-full bg-amber-200/40 blur-3xl" />

          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                Abonnements et charges fixes
              </p>

              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-950 md:text-[2.4rem] md:leading-[1.1]">
                Anticipez vos charges fixes
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                Suivez vos abonnements, loyers, assurances et prélèvements
                mensuels en toute sérénité. Ces charges fixes ne sont pas encore
                des transactions réelles : elles vous aident à anticiper ce qui
                revient chaque mois.
              </p>
            </div>

            {hasAccounts ? (
              <button
                type="button"
                onClick={openForm}
                className="flex w-fit items-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-md transition hover:-translate-y-0.5 hover:bg-emerald-400"
              >
                <Plus className="h-4 w-4" />
                Nouvelle charge fixe
              </button>
            ) : (
              <Link
                to="/comptes"
                className="flex w-fit items-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400"
              >
                <Plus className="h-4 w-4" />
                Créer un compte
              </Link>
            )}
          </div>
        </div>
      </section>

      {!hasAccounts && <NoAccountWarning />}

      {budgetError && (
        <BudgetErrorBanner message={budgetError} onClose={clearBudgetError} />
      )}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <PageStatCard
          title="Charges /mois"
          value={formatCurrency(monthlyTotal)}
          description="Total mensuel à anticiper"
          icon={<Repeat2 className="h-5 w-5" />}
          variant="rose"
        />

        <PageStatCard
          title="Revenus /mois"
          value={formatCurrency(monthlyIncomeTotal)}
          description="Salaire et revenus récurrents"
          icon={<WalletCards className="h-5 w-5" />}
          variant="emerald"
        />

        <PageStatCard
          title="Coût annuel"
          value={formatCurrency(yearlyTotal)}
          description="Charges projetées sur 12 mois"
          icon={<CalendarDays className="h-5 w-5" />}
          variant="amber"
        />

        <PageStatCard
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
        <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Prochaine échéance
              </p>

              <h2 className="mt-1 text-2xl font-black text-slate-950">
                À surveiller bientôt
              </h2>
            </div>

            <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
          </div>

          {nextPayment ? (
            <div className="mt-6 rounded-[1.5rem] bg-amber-50 p-5">
              <p className="text-sm font-semibold text-amber-700">
                {getNextPaymentLabel(nextPayment.dayOfMonth)}
              </p>

              <p className="mt-2 text-3xl font-black text-amber-950">
                {nextPayment.title}
              </p>

              <p className="mt-2 text-sm text-amber-800/80">
                Montant prévu :{' '}
                <span className="tabular">
                  {formatCurrency(nextPayment.amount)}
                </span>{' '}
                depuis le compte {getAccountName(nextPayment.accountId)}.
              </p>
            </div>
          ) : (
            <div className="mt-6 rounded-[1.5rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <p className="text-3xl">☕</p>

              <h3 className="mt-4 text-xl font-black text-slate-950">
                Rien de prévu
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Aucune charge fixe active pour le moment.
              </p>
            </div>
          )}
        </div>

        <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Lecture rapide
              </p>

              <h2 className="mt-1 text-2xl font-black text-slate-950">
                Poids des charges fixes
              </h2>
            </div>

            <div className="rounded-2xl bg-rose-50 p-3 text-rose-700">
              <ReceiptText className="h-5 w-5" />
            </div>
          </div>

          <p className="mt-6 text-sm leading-6 text-slate-600">
            Les charges fixes sont les dépenses les plus importantes à prévoir,
            car elles reviennent automatiquement. Pour l’instant, elles servent
            à anticiper le mois. Plus tard, elles pourront générer
            automatiquement des transactions.
          </p>

          <div className="mt-5 rounded-[1.5rem] bg-rose-50 p-5">
            <p className="text-sm font-semibold text-rose-700">
              Total à anticiper
            </p>

            <p className="tabular mt-2 text-3xl font-black text-rose-950">
              {formatCurrency(monthlyTotal)}
            </p>
          </div>
        </div>
      </section>

      <SessionCostCard recurringPayments={recurringPayments} />

      <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold text-emerald-700">
              Liste des charges fixes
            </p>

            <h2 className="mt-1 text-2xl font-black text-slate-950">
              {recurringPayments.length} charge
              {recurringPayments.length > 1 ? 's' : ''} fixe
              {recurringPayments.length > 1 ? 's' : ''}
            </h2>
          </div>

          {hasAccounts ? (
            <button
              type="button"
              onClick={openForm}
              className="flex w-fit items-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          ) : (
            <Link
              to="/comptes"
              className="flex w-fit items-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400"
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
                key={`${payment.id}-${payment.title}-${payment.amount}-${payment.dayOfMonth}-${payment.category}-${payment.accountId}-${payment.isActive}`}
                payment={payment}
                accountName={getAccountName(payment.accountId)}
                onToggle={toggleRecurringPayment}
                onEditRequest={openEditForm}
                onDeleteRequest={setPaymentToDelete}
              />
            ))
          ) : (
            <div className="rounded-[2rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <p className="text-3xl">{hasAccounts ? '🔁' : '🏦'}</p>

              <h3 className="mt-4 text-xl font-black text-slate-950">
                {hasAccounts
                  ? 'Aucune charge fixe'
                  : 'Aucun compte disponible'}
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                {hasAccounts
                  ? 'Ajoutez vos charges fixes pour mieux anticiper le mois.'
                  : 'Créez votre premier compte pour pouvoir enregistrer des abonnements et prélèvements.'}
              </p>
            </div>
          )}
        </div>
      </section>

      {shouldShowForm && (
        <RecurringPaymentFormModal
          formValues={displayedFormValues}
          formError={formError}
          accounts={accounts}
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
          description={`Vous êtes sur le point de supprimer "${paymentToDelete.title}". Cette charge fixe sera définitivement supprimée.`}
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
