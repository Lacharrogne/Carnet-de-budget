import { useState, type FormEvent } from 'react'
import { parseAmount } from '../lib/amounts'
import { useSearchParams } from 'react-router'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Coins,
  Percent,
  Plus,
  Trash2,
  WalletCards,
} from 'lucide-react'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import { useFormDraft } from '../lib/useFormDraft'
import { useSaving } from '../hooks/useSaving'
import { useBudgetData } from '../context/useBudgetData'
import type { Investment,InvestmentType } from '../types/investment'
import { formatCurrency } from '../utils/formatCurrency'
import StatCard from '../components/ui/StatCard'
import {
  type InvestmentFormValues,
  defaultInvestmentFormValues,
  INVESTMENT_DRAFT_KEY,
  investmentDraftHasContent,
  getInvestmentReturn,
  getInvestmentTypeLabel,
  getInvestmentTypeColor,
  getInvestmentFormValues,
  createInvestmentId,
} from '../components/investments/investmentsHelpers'
import { AllocationDonut } from '../components/investments/AllocationDonut'
import { InvestmentCard } from '../components/investments/InvestmentCard'
import { InvestmentFormModal } from '../components/investments/InvestmentFormModal'

export default function InvestmentsPage() {
  const { isSaving, save } = useSaving()
  const {
    investments,
    addInvestment,
    updateInvestment,
    updateInvestmentCurrentValue,
    deleteInvestment,
  } = useBudgetData()

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formValues, setFormValues] = useState<InvestmentFormValues>(
    defaultInvestmentFormValues,
  )
  const [formError, setFormError] = useState('')
  const [investmentToEdit, setInvestmentToEdit] =
    useState<Investment | null>(null)
  const [investmentToDelete, setInvestmentToDelete] =
    useState<Investment | null>(null)
  const [showDraftNotice, setShowDraftNotice] = useState(false)

  const [searchParams, setSearchParams] = useSearchParams()
  const action = searchParams.get('action')
  const shouldShowForm = isFormOpen || action === 'new'

  const { clearDraft } = useFormDraft({
    key: INVESTMENT_DRAFT_KEY,
    values: formValues,
    isOpen: isFormOpen,
    isEditing: Boolean(investmentToEdit),
    hasContent: investmentDraftHasContent,
    onRestore: (draft) => {
      setFormValues(draft)
      setInvestmentToEdit(null)
      setShowDraftNotice(true)
      setIsFormOpen(true)
    },
  })

  const discardDraft = () => {
    clearDraft()
    setShowDraftNotice(false)
    setFormValues(defaultInvestmentFormValues)
    setFormError('')
  }

  const totalInvested = investments.reduce((total, investment) => {
    return total + investment.investedAmount
  }, 0)

  const totalCurrentValue = investments.reduce((total, investment) => {
    return total + investment.currentValue
  }, 0)

  const totalGain = totalCurrentValue - totalInvested

  const totalReturn =
    totalInvested > 0 ? Math.round((totalGain / totalInvested) * 100) : 0

  const bestInvestment = [...investments].sort((first, second) => {
    return getInvestmentReturn(second) - getInvestmentReturn(first)
  })[0]

  const investmentTypes: InvestmentType[] = [
    'etf',
    'stock',
    'crypto',
    'real_estate',
    'cash',
    'other',
  ]

  // Répartition du portefeuille : uniquement les types réellement détenus,
  // triés par montant décroissant (alimente le donut).
  const allocation = investmentTypes
    .map((type) => ({
      type,
      label: getInvestmentTypeLabel(type),
      color: getInvestmentTypeColor(type),
      amount: investments
        .filter((investment) => investment.type === type)
        .reduce((total, investment) => total + investment.currentValue, 0),
    }))
    .filter((segment) => segment.amount > 0)
    .sort((first, second) => second.amount - first.amount)

  function clearActionParam() {
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.delete('action')
    setSearchParams(nextSearchParams, { replace: true })
  }

  function openForm() {
    setInvestmentToEdit(null)
    setFormValues(defaultInvestmentFormValues)
    setFormError('')
    setIsFormOpen(true)
  }

  function openEditForm(investment: Investment) {
    setInvestmentToEdit(investment)
    setFormValues(getInvestmentFormValues(investment))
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
    setInvestmentToEdit(null)
    setFormValues(defaultInvestmentFormValues)
    setFormError('')

    if (action === 'new') {
      clearActionParam()
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const title = formValues.title.trim()
    const emoji = formValues.emoji.trim() || '📈'
    const platform = formValues.platform.trim()
    const investedAmount = parseAmount(formValues.investedAmount)
    const currentValue = formValues.currentValue.trim()
      ? parseAmount(formValues.currentValue)
      : investedAmount

    if (!title) {
      setFormError('Ajoutez un nom pour ce placement.')
      return
    }

    if (!Number.isFinite(investedAmount) || investedAmount <= 0) {
      setFormError('Ajoutez un montant investi supérieur à 0 €.')
      return
    }

    if (!Number.isFinite(currentValue) || currentValue < 0) {
      setFormError('Ajoutez une valeur actuelle valide.')
      return
    }

    const nextInvestment: Investment = {
      id: investmentToEdit?.id ?? createInvestmentId(),
      title,
      emoji,
      type: formValues.type,
      platform,
      investedAmount,
      currentValue,
      note: formValues.note.trim() || undefined,
    }

    const isSaved = await save(
      () => (investmentToEdit ? updateInvestment(nextInvestment) : addInvestment(nextInvestment)),
      setFormError,
    )
    if (!isSaved) return

    closeForm()
  }

  function confirmDeleteInvestment() {
    if (!investmentToDelete) {
      return
    }

    deleteInvestment(investmentToDelete.id)
    setInvestmentToDelete(null)
  }

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden border-lime-200 bg-lime-100 rounded-3xl shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="pop-eyebrow">
                Investissements
              </p>

              <h1 className="pop-title mt-2">
                Suivez votre portefeuille
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                Suivez vos ETF, actions, cryptos et autres placements. Vous
                pouvez maintenant ajouter, modifier, ajuster la valeur actuelle
                ou supprimer un investissement.
              </p>
            </div>

            <button
              type="button"
              onClick={openForm}
              className="pop-btn pop-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Nouvel investissement
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <StatCard
          title="Valeur actuelle"
          value={formatCurrency(totalCurrentValue)}
          description="Total du portefeuille"
          icon={<WalletCards className="h-5 w-5" />}
          variant="emerald"
        />

        <StatCard
          title="Montant investi"
          value={formatCurrency(totalInvested)}
          description="Capital placé"
          icon={<Coins className="h-5 w-5" />}
          variant="blue"
        />

        <StatCard
          title="Gain / perte"
          value={`${totalGain >= 0 ? '+' : '-'}${formatCurrency(
            Math.abs(totalGain),
          )}`}
          description="Différence actuelle"
          icon={
            totalGain >= 0 ? (
              <ArrowUpRight className="h-5 w-5" />
            ) : (
              <ArrowDownRight className="h-5 w-5" />
            )
          }
          variant={totalGain >= 0 ? 'emerald' : 'rose'}
        />

        <StatCard
          title="Rendement"
          value={`${totalReturn >= 0 ? '+' : ''}${totalReturn}\u00a0%`}
          description="Performance globale"
          icon={<Percent className="h-5 w-5" />}
          variant={totalReturn >= 0 ? 'amber' : 'rose'}
        />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                Répartition
              </p>

              <h2 className="mt-1 text-slate-950 text-2xl">
                Par type d’actif
              </h2>
            </div>

            <div className="rounded-2xl bg-violet-50 p-3 text-violet-700">
              <BarChart3 className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-6">
            {allocation.length > 0 ? (
              <AllocationDonut
                segments={allocation}
                totalLabel={formatCurrency(totalCurrentValue)}
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-6 text-center text-sm text-slate-500">
                Ajoutez un placement pour visualiser la répartition de votre
                portefeuille.
              </div>
            )}
          </div>

          {bestInvestment && (
            <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-stone-50 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Top
                </span>

                <span className="truncate text-sm font-bold text-slate-700">
                  {bestInvestment.emoji} {bestInvestment.title}
                </span>
              </div>

              <span
                className={`tabular shrink-0 text-sm font-black ${
                  getInvestmentReturn(bestInvestment) >= 0
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {getInvestmentReturn(bestInvestment) >= 0 ? '+' : ''}
                {getInvestmentReturn(bestInvestment)}&nbsp;%
              </span>
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="pop-eyebrow">
                Portefeuille
              </p>

              <h2 className="mt-1 text-slate-950 text-2xl">
                {investments.length} placement
                {investments.length > 1 ? 's' : ''}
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
            {investments.length > 0 ? (
              investments.map((investment) => (
                <InvestmentCard
                  key={`${investment.id}-${investment.title}-${investment.type}-${investment.investedAmount}-${investment.currentValue}-${investment.platform}-${investment.emoji}`}
                  investment={investment}
                  onCurrentValueChange={updateInvestmentCurrentValue}
                  onEditRequest={openEditForm}
                  onDeleteRequest={setInvestmentToDelete}
                />
              ))
            ) : (
              <div className="rounded-3xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                <p className="text-3xl">📈</p>

                <h3 className="mt-4 text-xl text-slate-950">
                  Aucun investissement
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Ajoutez un placement pour commencer à suivre votre
                  portefeuille.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {shouldShowForm && (
        <InvestmentFormModal
          isSaving={isSaving}
          formValues={formValues}
          formError={formError}
          isEditing={Boolean(investmentToEdit)}
          showDraftNotice={showDraftNotice}
          onDiscardDraft={discardDraft}
          onClose={closeForm}
          onChange={setFormValues}
          onSubmit={handleSubmit}
        />
      )}

      {investmentToDelete && (
        <ConfirmActionModal
          eyebrow="Suppression"
          title="Supprimer cet investissement ?"
          description={`Vous êtes sur le point de supprimer "${investmentToDelete.title}". Ce placement sera retiré du suivi temporaire actuel.`}
          confirmLabel="Supprimer le placement"
          cancelLabel="Annuler"
          icon={<Trash2 className="h-5 w-5" />}
          variant="danger"
          onCancel={() => setInvestmentToDelete(null)}
          onConfirm={confirmDeleteInvestment}
        />
      )}
    </div>
  )
}
