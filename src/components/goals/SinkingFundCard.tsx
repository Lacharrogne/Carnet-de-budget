import { HandCoins, Pencil, PiggyBank, Trash2 } from 'lucide-react'
import type { SinkingFund } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import { getProgress, getRemainingAmount } from './goalsHelpers'

export function SinkingFundCard({
  fund,
  onSaveRequest,
  onUseRequest,
  onEditRequest,
  onDeleteRequest,
}: {
  fund: SinkingFund
  onSaveRequest: (fund: SinkingFund) => void
  /** Une fois atteint : reprendre ou dépenser l'argent. */
  onUseRequest: (fund: SinkingFund) => void
  onEditRequest: (fund: SinkingFund) => void
  onDeleteRequest: (fund: SinkingFund) => void
}) {
  const progress = getProgress(fund.currentAmount, fund.targetAmount)
  const remainingAmount = getRemainingAmount(fund.currentAmount, fund.targetAmount)
  const isCompleted = progress >= 100

  const remainingMonths =
    fund.monthlyContribution > 0
      ? Math.ceil(remainingAmount / fund.monthlyContribution)
      : 0

  return (
    <article className="bg-white transition hover:-translate-y-0.5 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="rounded-3xl border border-emerald-100 bg-emerald-50 p-4 text-3xl">
            {fund.emoji}
          </div>

          <div>
            <h2 className="text-lg text-slate-950">{fund.title}</h2>

            <p className="mt-1 text-sm text-slate-500">
              Mise de côté prévue&nbsp;:{' '}
              <span className="font-bold text-slate-700">
                {formatCurrency(fund.monthlyContribution)} / mois
              </span>
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-black ${
            isCompleted
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {isCompleted ? 'Complet' : `${progress}\u00a0%`}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Actuel
          </p>

          <p className="tabular mt-1 text-xl font-black text-slate-950">
            {formatCurrency(fund.currentAmount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Cible
          </p>

          <p className="tabular mt-1 text-xl font-black text-slate-950">
            {formatCurrency(fund.targetAmount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Estimation
          </p>

          <p className="mt-1 text-xl font-black text-emerald-700">
            {remainingMonths === 0 ? 'OK' : `${remainingMonths} mois`}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-bold text-slate-700">
            Progression du fonds
          </p>

          <p className="text-sm font-black text-slate-500">{progress}&nbsp;%</p>
        </div>

        <div className="h-4 overflow-hidden rounded-full bg-stone-100">
          <div
            className="h-full rounded-full bg-emerald-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {isCompleted ? (
          <button
            type="button"
            onClick={() => onUseRequest(fund)}
            className="pop-btn pop-btn-primary pop-btn-sm"
          >
            <HandCoins className="h-4 w-4" />
            Utiliser cet argent
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSaveRequest(fund)}
            className="pop-btn pop-btn-secondary pop-btn-sm"
          >
            <PiggyBank className="h-4 w-4" />
            Mettre de côté
          </button>
        )}

        <button
          type="button"
          aria-label={`Modifier ${fund.title}`}
          onClick={() => onEditRequest(fund)}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          <Pencil className="h-4 w-4" />
          Modifier
        </button>

        <button
          type="button"
          aria-label={`Supprimer ${fund.title}`}
          onClick={() => onDeleteRequest(fund)}
          className="pop-btn pop-btn-danger pop-btn-sm"
        >
          <Trash2 className="h-4 w-4" />
          Supprimer
        </button>
      </div>
    </article>
  )
}
