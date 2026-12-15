import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  ReceiptText,
  Repeat2,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  WalletCards,
  X,
} from 'lucide-react'

import BudgetErrorBanner from '../components/ui/BudgetErrorBanner'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import SessionCostCard from '../components/recurring/SessionCostCard'
import DraftNotice from '../components/ui/DraftNotice'
import { useFormDraft } from '../lib/useFormDraft'
import { useDialogA11y } from '../hooks/useDialogA11y'
import { useBudgetData } from '../context/useBudgetData'
import { budgetCategories } from '../data/budgetCategories'
import { getCategoryById } from '../services/budgetStatsService'
import {
  detectSubscriptions,
  getCandidateEmoji,
  type SubscriptionCandidate,
} from '../services/subscriptionDetectionService'
import type {
  Account,
  BudgetCategoryId,
  RecurringPayment,
  RecurringType,
} from '../types/budget'
import { formatCurrency } from '../utils/formatCurrency'

type RecurringPaymentFormValues = {
  title: string
  amount: string
  dayOfMonth: string
  category: BudgetCategoryId
  accountId: string
  type: RecurringType
}

const RECURRING_DRAFT_KEY = 'budget-recurring-draft'

function recurringDraftHasContent(
  values: RecurringPaymentFormValues,
): boolean {
  return Boolean(values.title.trim() || values.amount.trim())
}

const recurringCategoryOptions = budgetCategories.filter((category) => {
  return category.id !== 'transfer'
})

const defaultRecurringPaymentFormValues: RecurringPaymentFormValues = {
  title: '',
  amount: '',
  dayOfMonth: '1',
  category: recurringCategoryOptions[0].id,
  accountId: '',
  type: 'expense',
}

function createRecurringPaymentId() {
  return `recurring-payment-${Date.now()}`
}

function getRecurringPaymentFormValues(
  payment: RecurringPayment,
): RecurringPaymentFormValues {
  return {
    title: payment.title,
    amount: String(payment.amount),
    dayOfMonth: String(payment.dayOfMonth),
    category: payment.category,
    accountId: payment.accountId,
    type: payment.type,
  }
}

function getDefaultFormValues(accounts: Account[]): RecurringPaymentFormValues {
  return {
    ...defaultRecurringPaymentFormValues,
    accountId: accounts[0]?.id ?? '',
  }
}

function normalizeFormValues(
  values: RecurringPaymentFormValues,
  accounts: Account[],
) {
  if (values.accountId || accounts.length === 0) {
    return values
  }

  return getDefaultFormValues(accounts)
}

function parseAmount(value: string) {
  const normalizedValue = value.trim().replace(',', '.')

  if (!normalizedValue) {
    return 0
  }

  return Number(normalizedValue)
}

function getLastDayOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
}

function getSafeDayOfMonth(dayOfMonth: number, date: Date) {
  return Math.min(dayOfMonth, getLastDayOfMonth(date))
}

function getDaysBeforePayment(dayOfMonth: number) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const safeDayThisMonth = getSafeDayOfMonth(dayOfMonth, today)
  const nextPaymentDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    safeDayThisMonth,
  )

  if (nextPaymentDate < today) {
    const nextMonthDate = new Date(today.getFullYear(), today.getMonth() + 1, 1)
    const safeDayNextMonth = getSafeDayOfMonth(dayOfMonth, nextMonthDate)

    nextPaymentDate.setFullYear(nextMonthDate.getFullYear())
    nextPaymentDate.setMonth(nextMonthDate.getMonth())
    nextPaymentDate.setDate(safeDayNextMonth)
  }

  const differenceInMilliseconds = nextPaymentDate.getTime() - today.getTime()

  return Math.round(differenceInMilliseconds / (1000 * 60 * 60 * 24))
}

function getNextPaymentLabel(dayOfMonth: number) {
  const daysBeforePayment = getDaysBeforePayment(dayOfMonth)

  if (daysBeforePayment === 0) {
    return 'Aujourd’hui'
  }

  if (daysBeforePayment === 1) {
    return 'Demain'
  }

  return `Dans ${daysBeforePayment} jours`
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
  variant: 'emerald' | 'blue' | 'rose' | 'amber'
}) {
  const variants = {
    emerald: 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-emerald-100/70 text-emerald-900',
    blue: 'border-blue-200 bg-gradient-to-br from-blue-50 to-blue-100/70 text-blue-900',
    rose: 'border-rose-200 bg-gradient-to-br from-rose-50 to-rose-100/70 text-rose-900',
    amber: 'border-amber-200 bg-gradient-to-br from-amber-50 to-amber-100/70 text-amber-900',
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
          className="flex w-fit items-center justify-center gap-2 rounded-full bg-emerald-950 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-emerald-900"
        >
          <Plus className="h-4 w-4" />
          Créer un compte
        </Link>
      </div>
    </section>
  )
}

function RecurringPaymentFormModal({
  formValues,
  formError,
  accounts,
  isEditing,
  showDraftNotice,
  onDiscardDraft,
  onClose,
  onChange,
  onSubmit,
}: {
  formValues: RecurringPaymentFormValues
  formError: string
  accounts: Account[]
  isEditing: boolean
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onChange: (values: RecurringPaymentFormValues) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const selectedCategory =
    recurringCategoryOptions.find(
      (category) => category.id === formValues.category,
    ) ?? recurringCategoryOptions[0]

  const isIncome = formValues.type === 'income'

  function updateField<Field extends keyof RecurringPaymentFormValues>(
    field: Field,
    value: RecurringPaymentFormValues[Field],
  ) {
    onChange({
      ...formValues,
      [field]: value,
    })
  }

  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-3 backdrop-blur-sm md:items-center">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recurring-modal-title"
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-stone-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white/95 p-5 backdrop-blur">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-600">
                {isEditing
                  ? 'Modification'
                  : isIncome
                    ? 'Nouveau revenu récurrent'
                    : 'Nouvelle charge fixe'}
              </p>

              <h2
                id="recurring-modal-title"
                className="mt-1 text-2xl font-black text-slate-950"
              >
                {isEditing
                  ? isIncome
                    ? 'Modifier ce revenu récurrent'
                    : 'Modifier cette charge fixe'
                  : isIncome
                    ? 'Ajouter un revenu récurrent'
                    : 'Ajouter une charge fixe'}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {isIncome
                  ? 'Salaire, aide ou tout revenu qui revient chaque mois.'
                  : 'Abonnement, loyer, assurance ou prélèvement mensuel.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-stone-100 p-3 text-slate-500 transition hover:bg-stone-200 hover:text-slate-950"
              aria-label="Fermer le formulaire"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-5 p-5">
          {showDraftNotice && !isEditing && (
            <DraftNotice onDiscard={onDiscardDraft} />
          )}

          <div className="rounded-[1.5rem] border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center gap-4">
              <div className="rounded-2xl bg-white p-4">
                <span className="text-3xl">{selectedCategory.emoji}</span>
              </div>

              <div>
                <p className="font-black text-slate-950">
                  {selectedCategory.name}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {selectedCategory.description}
                </p>
              </div>
            </div>
          </div>

          <div>
            <span className="text-sm font-bold text-slate-700">Nature</span>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateField('type', 'expense')}
                aria-pressed={!isIncome}
                className={`rounded-2xl border px-4 py-3 text-sm font-bold transition ${
                  !isIncome
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-stone-200 bg-stone-50 text-slate-500 hover:bg-stone-100'
                }`}
              >
                Charge (sortie)
              </button>

              <button
                type="button"
                onClick={() => updateField('type', 'income')}
                aria-pressed={isIncome}
                className={`rounded-2xl border px-4 py-3 text-sm font-bold transition ${
                  isIncome
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-stone-200 bg-stone-50 text-slate-500 hover:bg-stone-100'
                }`}
              >
                Revenu (entrée)
              </button>
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-bold text-slate-700">Nom</span>

            <input
              value={formValues.title}
              onChange={(event) => updateField('title', event.target.value)}
              placeholder={
                isIncome
                  ? 'Ex : Salaire, allocation...'
                  : 'Ex : Netflix, loyer, assurance...'
              }
              className="mt-2 h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:border-emerald-300 focus:bg-white focus:ring-4 focus:ring-emerald-100"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Montant mensuel
              </span>

              <input
                value={formValues.amount}
                onChange={(event) => updateField('amount', event.target.value)}
                placeholder="Ex : 14"
                inputMode="decimal"
                aria-label="Montant mensuel en euros"
                className="mt-2 h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:border-emerald-300 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              />
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">
                Jour du mois
              </span>

              <input
                value={formValues.dayOfMonth}
                onChange={(event) =>
                  updateField('dayOfMonth', event.target.value)
                }
                placeholder="Ex : 5"
                inputMode="numeric"
                className="mt-2 h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:border-emerald-300 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">
                Catégorie
              </span>

              <select
                value={formValues.category}
                onChange={(event) =>
                  updateField('category', event.target.value as BudgetCategoryId)
                }
                className="mt-2 h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm font-bold text-slate-700 outline-none transition focus:border-emerald-300 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              >
                {recurringCategoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.emoji} {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">Compte</span>

              <select
                value={formValues.accountId}
                onChange={(event) =>
                  updateField('accountId', event.target.value)
                }
                className="mt-2 h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm font-bold text-slate-700 outline-none transition focus:border-emerald-300 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              >
                <option value="">Choisir un compte</option>

                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.emoji} {account.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {formError && (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 md:flex-row md:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-stone-100 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-stone-200"
            >
              Annuler
            </button>

            <button
              type="submit"
              className="rounded-full bg-emerald-950 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-900"
            >
              {isEditing
                ? 'Enregistrer les modifications'
                : 'Ajouter la charge fixe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function RecurringPaymentCard({
  payment,
  accountName,
  onToggle,
  onEditRequest,
  onDeleteRequest,
}: {
  payment: RecurringPayment
  accountName: string
  onToggle: (paymentId: string) => void
  onEditRequest: (payment: RecurringPayment) => void
  onDeleteRequest: (payment: RecurringPayment) => void
}) {
  const category = getCategoryById(payment.category)
  const isIncome = payment.type === 'income'

  return (
    <article className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div className={`rounded-3xl border p-4 ${category.colorClass}`}>
            <span className="text-3xl">{category.emoji}</span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl font-black text-slate-950">
                {payment.title}
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-xs font-black ${
                  isIncome
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {isIncome ? 'Revenu' : 'Charge'}
              </span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-black ${
                  payment.isActive
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-stone-100 text-slate-500'
                }`}
              >
                {payment.isActive ? 'Active' : 'Désactivée'}
              </span>
            </div>

            <p className="mt-1 text-sm text-slate-500">
              {category.name} · {accountName} · Le {payment.dayOfMonth} du mois
            </p>
          </div>
        </div>

        <div className="text-left md:text-right">
          <p
            className={`tabular text-2xl font-black ${
              isIncome ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {isIncome ? '+' : '-'}
            {formatCurrency(payment.amount)}
          </p>

          <p className="mt-1 text-sm font-bold text-slate-500">
            {payment.isActive
              ? getNextPaymentLabel(payment.dayOfMonth)
              : 'Non comptée'}
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Montant
          </p>

          <p className="tabular mt-2 text-xl font-black text-slate-950">
            {formatCurrency(payment.amount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Prochaine échéance
          </p>

          <p className="mt-2 text-xl font-black text-amber-700">
            {payment.isActive
              ? getNextPaymentLabel(payment.dayOfMonth)
              : 'Désactivée'}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Compte
          </p>

          <p className="mt-2 truncate text-xl font-black text-slate-950">
            {accountName}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onEditRequest(payment)}
          className="flex items-center gap-2 rounded-full bg-stone-100 px-4 py-2 text-sm font-black text-slate-600 transition hover:bg-stone-200 hover:text-slate-950"
        >
          <Pencil className="h-4 w-4" />
          Modifier
        </button>

        <button
          type="button"
          onClick={() => onToggle(payment.id)}
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-black transition ${
            payment.isActive
              ? 'bg-stone-100 text-slate-600 hover:bg-stone-200'
              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
          }`}
        >
          {payment.isActive ? (
            <ToggleLeft className="h-4 w-4" />
          ) : (
            <ToggleRight className="h-4 w-4" />
          )}
          {payment.isActive ? 'Désactiver' : 'Réactiver'}
        </button>

        <button
          type="button"
          onClick={() => onDeleteRequest(payment)}
          className="flex items-center gap-2 rounded-full bg-rose-50 px-4 py-2 text-sm font-black text-rose-700 transition hover:bg-rose-100"
        >
          <Trash2 className="h-4 w-4" />
          Supprimer
        </button>
      </div>
    </article>
  )
}

function DetectedSubscriptions({
  candidates,
  getAccountName,
  onAdd,
  onDismiss,
}: {
  candidates: SubscriptionCandidate[]
  getAccountName: (accountId: string) => string
  onAdd: (candidate: SubscriptionCandidate) => void
  onDismiss: (key: string) => void
}) {
  if (candidates.length === 0) {
    return null
  }

  return (
    <section className="overflow-hidden rounded-[2rem] border border-emerald-100 bg-emerald-50/60 p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
            Détecté pour vous
          </p>

          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-950">
            Abonnements repérés dans vos dépenses
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Ces dépenses reviennent régulièrement. Ajoutez-les en un clic pour
            mieux anticiper vos charges fixes — ou ignorez celles qui n’en sont
            pas.
          </p>
        </div>

        <div className="hidden rounded-2xl bg-emerald-100 p-3 text-emerald-700 sm:block">
          <Sparkles className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
        {candidates.map((candidate) => (
          <article
            key={candidate.key}
            className="flex flex-col gap-4 rounded-[1.5rem] border border-emerald-100 bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-2xl">
                  {getCandidateEmoji(candidate)}
                </div>

                <div className="min-w-0">
                  <p className="truncate font-black text-slate-950">
                    {candidate.title}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    Vu {candidate.occurrences} fois sur {candidate.monthsCount}{' '}
                    mois · le {candidate.dayOfMonth} du mois
                  </p>
                </div>
              </div>

              <p className="tabular shrink-0 text-right font-black text-slate-950">
                {formatCurrency(candidate.amount)}
                <span className="block text-xs font-semibold text-slate-400">
                  ~{formatCurrency(candidate.yearlyEstimate)} / an
                </span>
              </p>
            </div>

            <p className="text-xs text-slate-500">
              {getCategoryById(candidate.category).name} ·{' '}
              {getAccountName(candidate.accountId)}
            </p>

            <div className="mt-auto flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onAdd(candidate)}
                className="flex items-center gap-2 rounded-full bg-emerald-950 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-900"
              >
                <Plus className="h-4 w-4" />
                Ajouter en charge fixe
              </button>

              <button
                type="button"
                onClick={() => onDismiss(candidate.key)}
                className="flex items-center gap-2 rounded-full bg-stone-100 px-4 py-2 text-sm font-bold text-slate-600 transition hover:bg-stone-200"
              >
                <X className="h-4 w-4" />
                Ignorer
              </button>
            </div>
          </article>
        ))}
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
      <section className="animate-rise overflow-hidden rounded-[1.75rem] border border-amber-200 bg-gradient-to-br from-amber-100 via-amber-50 to-[#fffef9] shadow-md">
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
                className="flex w-fit items-center gap-2 rounded-full bg-emerald-950 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-emerald-900"
              >
                <Plus className="h-4 w-4" />
                Nouvelle charge fixe
              </button>
            ) : (
              <Link
                to="/comptes"
                className="flex w-fit items-center gap-2 rounded-full bg-emerald-950 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-900"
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
              <p className="text-sm font-semibold text-emerald-600">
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
              <p className="text-sm font-semibold text-emerald-600">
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
            <p className="text-sm font-semibold text-emerald-600">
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
              className="flex w-fit items-center gap-2 rounded-full bg-emerald-950 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-900"
            >
              <Plus className="h-4 w-4" />
              Ajouter
            </button>
          ) : (
            <Link
              to="/comptes"
              className="flex w-fit items-center gap-2 rounded-full bg-emerald-950 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-900"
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