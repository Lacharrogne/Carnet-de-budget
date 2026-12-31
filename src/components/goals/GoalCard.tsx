import { CalendarDays, HandCoins, Pencil, PiggyBank, Trash2 } from 'lucide-react'
import type { SavingGoal } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  getProgress,
  getRemainingAmount,
  getDeadlinePlan,
} from './goalsHelpers'

export function GoalCard({
  goal,
  nowMs,
  onSaveRequest,
  onUseRequest,
  onEditRequest,
  onDeleteRequest,
}: {
  goal: SavingGoal
  nowMs: number
  onSaveRequest: (goal: SavingGoal) => void
  /** Une fois atteint : reprendre ou dépenser l'argent. */
  onUseRequest: (goal: SavingGoal) => void
  onEditRequest: (goal: SavingGoal) => void
  onDeleteRequest: (goal: SavingGoal) => void
}) {
  const progress = getProgress(goal.currentAmount, goal.targetAmount)
  const remainingAmount = getRemainingAmount(goal.currentAmount, goal.targetAmount)
  const isCompleted = progress >= 100
  const deadlinePlan =
    goal.deadline && !isCompleted
      ? getDeadlinePlan(goal.deadline, remainingAmount, nowMs)
      : null

  return (
    <article className="bg-white transition hover:-translate-y-0.5 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div className="shrink-0 rounded-3xl border border-violet-100 bg-violet-50 p-4 text-3xl">
            {goal.emoji}
          </div>

          <div className="min-w-0">
            <h2 className="break-words text-lg text-slate-950">{goal.title}</h2>

            {goal.deadline && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                <CalendarDays className="h-4 w-4" />
                Objectif avant le{' '}
                {new Intl.DateTimeFormat('fr-FR').format(
                  new Date(`${goal.deadline}T12:00:00`),
                )}
              </p>
            )}
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-black ${
            isCompleted
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-violet-50 text-violet-700'
          }`}
        >
          {isCompleted ? 'Terminé' : `${progress}\u00a0%`}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Mis de côté
          </p>

          <p className="tabular mt-1 text-xl font-black text-slate-950">
            {formatCurrency(goal.currentAmount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Objectif
          </p>

          <p className="tabular mt-1 text-xl font-black text-slate-950">
            {formatCurrency(goal.targetAmount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Restant
          </p>

          <p className="tabular mt-1 text-xl font-black text-violet-700">
            {formatCurrency(remainingAmount)}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-bold text-slate-700">Progression</p>
          <p className="text-sm font-black text-slate-500">{progress}&nbsp;%</p>
        </div>

        <div className="h-4 overflow-hidden rounded-full bg-stone-100">
          <div
            className={`h-full rounded-full ${
              isCompleted ? 'bg-emerald-500' : 'bg-violet-500'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {deadlinePlan && (
        <div
          className={`mt-4 rounded-2xl border p-4 text-sm leading-6 ${
            deadlinePlan.isPast
              ? 'border-slate-900 bg-amber-100 text-amber-900 shadow-md'
              : 'border-slate-900 bg-violet-100 text-violet-900 shadow-md'
          }`}
        >
          {deadlinePlan.isPast ? (
            <p>
              <span className="font-black">Échéance dépassée.</span> Il reste{' '}
              <span className="tabular font-bold">
                {formatCurrency(remainingAmount)}
              </span>{' '}
              à mettre de côté. Vous pouvez décaler la date dans «&nbsp;Modifier&nbsp;».
            </p>
          ) : (
            <p>
              {deadlinePlan.monthsLeft > 1 ? (
                <>
                  Pour y arriver à temps, mettez environ{' '}
                  <span className="tabular font-black">
                    {formatCurrency(deadlinePlan.monthlyNeeded)}
                  </span>{' '}
                  de côté par mois.{' '}
                  <span className="text-violet-700/80">
                    Encore {deadlinePlan.monthsLeft} mois (
                    {deadlinePlan.daysLeft} jours).
                  </span>
                </>
              ) : (
                <>
                  Il reste{' '}
                  <span className="tabular font-black">
                    {formatCurrency(remainingAmount)}
                  </span>{' '}
                  à mettre de côté{' '}
                  {deadlinePlan.daysLeft === 0
                    ? 'aujourd’hui.'
                    : `en ${deadlinePlan.daysLeft} jour${deadlinePlan.daysLeft > 1 ? 's' : ''}.`}
                </>
              )}
            </p>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {isCompleted ? (
          <button
            type="button"
            onClick={() => onUseRequest(goal)}
            className="pop-btn pop-btn-primary pop-btn-sm"
          >
            <HandCoins className="h-4 w-4" />
            Utiliser cet argent
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSaveRequest(goal)}
            className="pop-btn pop-btn-primary pop-btn-sm"
          >
            <PiggyBank className="h-4 w-4" />
            Mettre de côté
          </button>
        )}

        <button
          type="button"
          aria-label={`Modifier ${goal.title}`}
          onClick={() => onEditRequest(goal)}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          <Pencil className="h-4 w-4" />
          Modifier
        </button>

        <button
          type="button"
          aria-label={`Supprimer ${goal.title}`}
          onClick={() => onDeleteRequest(goal)}
          className="pop-btn pop-btn-danger pop-btn-sm"
        >
          <Trash2 className="h-4 w-4" />
          Supprimer
        </button>
      </div>
    </article>
  )
}
