import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  AlertTriangle,
  Banknote,
  CreditCard,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingDown,
  WalletCards,
} from 'lucide-react'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import { useFormDraft } from '../lib/useFormDraft'
import { useTitleName } from '../lib/pageTitle'
import { clearFormDraft, loadFormDraft, saveFormDraft } from '../lib/formDraft'
import { parseDecimal } from '../lib/amounts'
import { useSaving } from '../hooks/useSaving'
import { openAccounts } from '../lib/closedAccounts'
import { useBudgetData } from '../context/useBudgetData'
import type { Debt } from '../types/debt'
import { formatCurrency } from '../utils/formatCurrency'
import {
  type DebtFormValues,
  type RepaymentFormValues,
  REPAYMENT_DRAFT_KEY,
  type RepaymentDraft,
  DEBT_DRAFT_KEY,
  debtDraftHasContent,
  defaultDebtFormValues,
  createDebtId,
  getDebtFormValues,
  getDefaultRepaymentFormValues,
  parseAmount,
} from '../components/debts/debtsHelpers'
import { DebtFormModal } from '../components/debts/DebtFormModal'
import { RepaymentFormModal } from '../components/debts/RepaymentFormModal'
import { DebtCard } from '../components/debts/DebtCard'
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
              Créez d’abord un compte pour rembourser une dette
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-800">
              Le remboursement doit venir d’un vrai compte. Une transaction sera
              créée automatiquement et le solde du compte sera corrigé.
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

export default function DebtsPage() {
  const { isSaving, save } = useSaving()
  const {
    accounts: allAccounts,
    debts,
    transactions,
    clearBudgetError,
    addDebt,
    updateDebt,
    repayDebtFromAccount,
    deleteDebt,
  } = useBudgetData()
  const accounts = openAccounts(allAccounts)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formValues, setFormValues] =
    useState<DebtFormValues>(defaultDebtFormValues)
  const [formError, setFormError] = useState('')
  const [debtToEdit, setDebtToEdit] = useState<Debt | null>(null)
  const [debtToDelete, setDebtToDelete] = useState<Debt | null>(null)
  const [showDraftNotice, setShowDraftNotice] = useState(false)

  const [searchParams, setSearchParams] = useSearchParams()

  const { clearDraft } = useFormDraft({
    key: DEBT_DRAFT_KEY,
    values: formValues,
    isOpen: isFormOpen || searchParams.get('action') === 'new',
    isEditing: Boolean(debtToEdit),
    hasContent: debtDraftHasContent,
    onRestore: (draft) => {
      setFormValues(draft)
      setDebtToEdit(null)
      setShowDraftNotice(true)
      setIsFormOpen(true)
    },
  })

  const discardDraft = () => {
    clearDraft()
    setShowDraftNotice(false)
    setFormValues(defaultDebtFormValues)
    setFormError('')
  }
  const [debtToRepay, setDebtToRepay] = useState<Debt | null>(null)
  const [repaymentFormValues, setRepaymentFormValues] =
    useState<RepaymentFormValues>({
      accountId: '',
      amount: '',
    })
  const [repaymentFormError, setRepaymentFormError] = useState('')
  const [showRepaymentDraftNotice, setShowRepaymentDraftNotice] =
    useState(false)
  const repaymentRestored = useRef(false)
  // Un nom avec un chiffre (« Prêt 1500 ») pourrait dire le montant : le titre reste « Dettes ».
  const openDebt = debtToRepay ?? debtToEdit ?? debtToDelete
  useTitleName(openDebt && !/\d/.test(openDebt.title) ? openDebt.title : null)

  // Sauvegarde du brouillon de remboursement (contextuel : lié à la dette).
  useEffect(() => {
    if (!debtToRepay || !repaymentFormValues.amount.trim()) return
    const draft: RepaymentDraft = {
      debtId: debtToRepay.id,
      accountId: repaymentFormValues.accountId,
      amount: repaymentFormValues.amount,
    }
    saveFormDraft(REPAYMENT_DRAFT_KEY, draft)
  }, [debtToRepay, repaymentFormValues])

  // Restauration au retour : on rouvre le remboursement sur la bonne dette.
  useEffect(() => {
    if (repaymentRestored.current) return

    const draft = loadFormDraft<RepaymentDraft>(REPAYMENT_DRAFT_KEY)
    if (!draft) {
      repaymentRestored.current = true
      return
    }

    const debt = debts.find((item) => item.id === draft.debtId)
    if (debt) {
      repaymentRestored.current = true
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Restauration d'un brouillon : elle dépend de données chargées de façon asynchrone (comptes, dettes, objectifs), donc impossible en état initial. Protégée par une ref pour ne s'exécuter qu'une fois.
      setDebtToRepay(debt)
      setRepaymentFormValues({
        accountId: draft.accountId,
        amount: draft.amount,
      })
      setShowRepaymentDraftNotice(true)
    } else if (debts.length > 0) {
      // La dette n'existe plus → brouillon obsolète.
      repaymentRestored.current = true
      clearFormDraft(REPAYMENT_DRAFT_KEY)
    }
  }, [debts])

  const discardRepaymentDraft = () => {
    clearFormDraft(REPAYMENT_DRAFT_KEY)
    setShowRepaymentDraftNotice(false)
    setRepaymentFormValues((current) => ({ ...current, amount: '' }))
    setRepaymentFormError('')
  }

  const action = searchParams.get('action')
  const shouldShowForm = isFormOpen || action === 'new'
  const canRepay = accounts.length > 0

  const totalDebtAmount = debts.reduce((total, debt) => {
    return total + debt.totalAmount
  }, 0)

  const totalRemainingAmount = debts.reduce((total, debt) => {
    return total + debt.remainingAmount
  }, 0)

  const totalPaidAmount = totalDebtAmount - totalRemainingAmount

  const totalMonthlyPayments = debts
    .filter((debt) => debt.remainingAmount > 0)
    .reduce((total, debt) => {
      return total + Math.min(debt.monthlyPayment, debt.remainingAmount)
    }, 0)

  const globalProgress =
    totalDebtAmount > 0
      ? Math.round((totalPaidAmount / totalDebtAmount) * 100)
      : 0

  const paidDebtsCount = debts.filter((debt) => debt.remainingAmount <= 0).length

  function clearActionParam() {
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.delete('action')
    setSearchParams(nextSearchParams, { replace: true })
  }

  function openForm() {
    clearBudgetError()
    setDebtToEdit(null)
    setFormValues(defaultDebtFormValues)
    setFormError('')
    setIsFormOpen(true)
  }

  function openEditForm(debt: Debt) {
    clearBudgetError()
    setDebtToEdit(debt)
    setFormValues(getDebtFormValues(debt))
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
    setDebtToEdit(null)
    setFormValues(defaultDebtFormValues)
    setFormError('')

    if (action === 'new') {
      clearActionParam()
    }
  }

  function openRepaymentForm(debt: Debt, presetAmount?: number) {
    clearBudgetError()

    if (!canRepay) {
      setRepaymentFormError('Créez d’abord un compte pour rembourser une dette.')
      return
    }

    setDebtToRepay(debt)
    setRepaymentFormValues(
      getDefaultRepaymentFormValues(accounts, transactions, debt, presetAmount),
    )
    setRepaymentFormError('')
  }

  function closeRepaymentForm() {
    clearFormDraft(REPAYMENT_DRAFT_KEY)
    setShowRepaymentDraftNotice(false)
    setDebtToRepay(null)
    setRepaymentFormValues({
      accountId: '',
      amount: '',
    })
    setRepaymentFormError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const title = formValues.title.trim()
    const emoji = formValues.emoji.trim() || '💳'
    const totalAmount = parseAmount(formValues.totalAmount)
    const remainingAmount = parseAmount(formValues.remainingAmount)
    const monthlyPayment = formValues.monthlyPayment.trim() ? parseAmount(formValues.monthlyPayment) : 0
    const interestRate = parseDecimal(formValues.interestRate)

    if (!title) {
      setFormError('Ajoutez un nom pour cette dette.')
      return
    }

    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      setFormError('Ajoutez un montant total supérieur à 0.')
      return
    }

    if (
      !Number.isFinite(remainingAmount) ||
      remainingAmount < 0 ||
      remainingAmount > totalAmount
    ) {
      setFormError(
        'Le montant restant doit être compris entre 0 et le montant total.',
      )
      return
    }

    // Une somme due à un proche se rembourse souvent sans mensualité fixe.
    if (!Number.isFinite(monthlyPayment) || monthlyPayment < 0) {
      setFormError('Vérifiez la mensualité, ou laissez-la à zéro.')
      return
    }

    if (!Number.isFinite(interestRate) || interestRate < 0) {
      setFormError('Le taux doit être supérieur ou égal à 0.')
      return
    }

    const nextDebt: Debt = {
      id: debtToEdit?.id ?? createDebtId(),
      title,
      emoji,
      totalAmount,
      remainingAmount,
      monthlyPayment,
      interestRate,
    }

    const isSaved = await save(
      () => (debtToEdit ? updateDebt(nextDebt) : addDebt(nextDebt)),
      setFormError,
    )
    if (!isSaved) return

    closeForm()
  }

  async function handleRepaymentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!debtToRepay) {
      return
    }

    const amount = parseAmount(repaymentFormValues.amount)

    if (!repaymentFormValues.accountId) {
      setRepaymentFormError('Choisissez le compte utilisé pour le remboursement.')
      return
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setRepaymentFormError('Saisissez un montant valide, supérieur à 0.')
      return
    }

    if (amount > debtToRepay.remainingAmount) {
      setRepaymentFormError(
        'Le montant ne peut pas dépasser le reste de la dette.',
      )
      return
    }

    const isSaved = await save(
      () => repayDebtFromAccount(debtToRepay.id, repaymentFormValues.accountId, amount),
      setRepaymentFormError,
    )
    if (!isSaved) return

    closeRepaymentForm()
  }

  function confirmDeleteDebt() {
    if (!debtToDelete) {
      return
    }

    deleteDebt(debtToDelete.id)
    setDebtToDelete(null)
  }

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden border-rose-200 bg-rose-100 rounded-3xl shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="pop-eyebrow">
                Dettes et remboursements
              </p>

              <h1 className="pop-title mt-2">
                Ce qu’il vous reste à rembourser
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                Suivez vos crédits, paiements en plusieurs fois et dettes
                personnelles. Chaque remboursement est pris sur un de vos
                comptes et crée la transaction correspondante.
              </p>
            </div>

            <button
              type="button"
              onClick={openForm}
              className="pop-btn pop-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Nouvelle dette
            </button>
          </div>
        </div>
      </section>

      {!canRepay && <NoAccountWarning />}

      <section className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <StatCard
          title="Dette restante"
          value={formatCurrency(totalRemainingAmount)}
          description="Montant encore à rembourser"
          icon={<CreditCard className="h-5 w-5" />}
          variant="rose"
        />

        <StatCard
          title="Déjà remboursé"
          value={formatCurrency(totalPaidAmount)}
          description="Progression globale"
          icon={<ShieldCheck className="h-5 w-5" />}
          variant="emerald"
        />

        <StatCard
          title="Mensualités"
          value={formatCurrency(totalMonthlyPayments)}
          description="Remboursement prévu chaque mois"
          icon={<Banknote className="h-5 w-5" />}
          variant="amber"
        />

        <StatCard
          title="Progression"
          value={`${globalProgress}\u00a0%`}
          description={`${paidDebtsCount} dette${
            paidDebtsCount > 1 ? 's' : ''
          } terminée${paidDebtsCount > 1 ? 's' : ''}`}
          icon={<TrendingDown className="h-5 w-5" />}
          variant="blue"
        />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 break-words">
              <p className="pop-eyebrow">
                Vue globale
              </p>

              <h2 className="mt-1 text-slate-950 text-2xl">
                Remboursement global à {globalProgress}&nbsp;%
              </h2>
            </div>

            <div className="rounded-2xl bg-rose-50 p-3 text-rose-700">
              <WalletCards className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-6 h-5 overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-rose-500"
              style={{ width: `${globalProgress}%` }}
            />
          </div>

          <p className="mt-5 text-sm leading-6 text-slate-600">
            Vous avez déjà remboursé{' '}
            <span className="tabular font-black text-emerald-700">
              {formatCurrency(totalPaidAmount)}
            </span>{' '}
            sur un total initial de{' '}
            <span className="tabular font-black text-slate-950">
              {formatCurrency(totalDebtAmount)}
            </span>
            .
          </p>
        </div>

        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                Analyse rapide
              </p>

              <h2 className="mt-1 text-slate-950 text-2xl">
                Ce qu’il faut surveiller
              </h2>
            </div>

            <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <div className="rounded-2xl bg-rose-50 p-5">
              <p className="text-sm font-semibold text-rose-700">
                Poids mensuel
              </p>

              <p className="tabular mt-2 text-3xl font-black text-rose-950">
                {formatCurrency(totalMonthlyPayments)}
              </p>

              <p className="mt-2 text-sm text-rose-800">
                C’est le montant prévu chaque mois pour les dettes encore en
                cours.
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-50 p-5">
              <p className="text-sm font-semibold text-emerald-700">
                Remboursements
              </p>

              <p className="mt-2 text-xl font-black text-emerald-950">
                Reliés à vos comptes
              </p>

              <p className="mt-2 text-sm text-emerald-800">
                Chaque remboursement retire l’argent d’un compte et
                diminue la dette.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="pop-eyebrow">
              Liste des dettes
            </p>

            <h2 className="mt-1 text-slate-950 text-2xl">
              {debts.length} dette{debts.length > 1 ? 's' : ''}
            </h2>
          </div>

          <button
            type="button"
            onClick={openForm}
            className="pop-btn pop-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Ajouter
          </button>
        </div>

        <div className="mt-6 space-y-4">
          {debts.length > 0 ? (
            debts.map((debt) => (
              <DebtCard
                key={`${debt.id}-${debt.title}-${debt.totalAmount}-${debt.remainingAmount}-${debt.monthlyPayment}-${debt.interestRate}`}
                debt={debt}
                canRepay={canRepay}
                onRepayRequest={openRepaymentForm}
                onEditRequest={openEditForm}
                onDeleteRequest={setDebtToDelete}
              />
            ))
          ) : (
            <div className="rounded-3xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <p className="text-3xl">🎉</p>

              <h3 className="mt-4 text-xl text-slate-950">
                Aucune dette enregistrée
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Ajoutez une dette uniquement si vous souhaitez suivre un
                remboursement.
              </p>
            </div>
          )}
        </div>
      </section>

      {shouldShowForm && (
        <DebtFormModal
          isSaving={isSaving}
          formValues={formValues}
          formError={formError}
          isEditing={Boolean(debtToEdit)}
          showDraftNotice={showDraftNotice}
          onDiscardDraft={discardDraft}
          onClose={closeForm}
          onChange={setFormValues}
          onSubmit={handleSubmit}
        />
      )}

      {debtToRepay && (
        <RepaymentFormModal
          isSaving={isSaving}
          debt={debtToRepay}
          accounts={accounts}
          formValues={repaymentFormValues}
          formError={repaymentFormError}
          showDraftNotice={showRepaymentDraftNotice}
          onDiscardDraft={discardRepaymentDraft}
          onClose={closeRepaymentForm}
          onChange={setRepaymentFormValues}
          onSubmit={handleRepaymentSubmit}
        />
      )}

      {debtToDelete && (
        <ConfirmActionModal
          eyebrow="Suppression"
          title="Supprimer cette dette ?"
          description={`Vous êtes sur le point de supprimer «\u00a0${debtToDelete.title}\u00a0». Cette action retirera cette dette de votre suivi.`}
          confirmLabel="Supprimer la dette"
          cancelLabel="Annuler"
          icon={<Trash2 className="h-5 w-5" />}
          variant="danger"
          onCancel={() => setDebtToDelete(null)}
          onConfirm={confirmDeleteDebt}
        />
      )}
    </div>
  )
}
