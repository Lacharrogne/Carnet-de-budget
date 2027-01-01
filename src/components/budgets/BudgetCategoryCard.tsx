import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Trash2 } from 'lucide-react'

import { categoryMonthLink } from '../../lib/movementFilter'
import ConfirmActionModal from '../ui/ConfirmActionModal'
import { AmountSlider } from '../ui/AmountSlider'
import { amountOf, amountText, roundCeiling } from '../../lib/amounts'
import { type SpendingAverage } from '../../lib/spendingHabits'
import type { BudgetCategoryId } from '../../types/budget'
import { formatCurrency, formatOutflow } from '../../utils/formatCurrency'
import {
  getBudgetStatusClasses,
  getBudgetStatusLabel,
  averageMarker,
  averageHint,
  describeSavingBudget,
} from './budgetsHelpers'

export function BudgetCategoryCard({
  categoryId,
  emoji,
  name,
  description,
  spent,
  limit,
  remaining,
  percentage,
  progressLabel,
  status,
  isSetAside,
  average,
  monthKey,
  monthLabel,
  isNextMonth,
  onLimitChange,
  onDelete,
}: {
  categoryId: BudgetCategoryId
  emoji: string
  name: string
  description: string
  spent: number
  limit: number
  remaining: number
  percentage: number
  progressLabel: string
  status: string
  /** Épargne : un montant à atteindre, jamais un dépassement. */
  isSetAside: boolean
  average: SpendingAverage | null
  monthKey: string
  monthLabel: string
  /** Mois pas encore commencé : seule la limite a un sens. */
  isNextMonth: boolean
  onLimitChange: (categoryId: BudgetCategoryId, value: number) => Promise<string>
  onDelete: (categoryId: BudgetCategoryId) => Promise<string>
}) {
  const statusClasses = getBudgetStatusClasses(status)
  const [limitInput, setLimitInput] = useState(amountText(limit))
  // Échelle fixée à l'ouverture : elle ne doit pas bouger sous le doigt.
  const [scale] = useState(() =>
    roundCeiling(Math.max(limit, spent, average?.amount ?? 0, 100) * 1.5),
  )

  // Le curseur envoie des dizaines de valeurs : on enregistre quand il se pose.
  const saveTimer = useRef<number | undefined>(undefined)
  const pendingSave = useRef<(() => void) | null>(null)
  const lastSave = useRef<Promise<void>>(Promise.resolve())
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  useEffect(
    () => () => {
      window.clearTimeout(saveTimer.current)
      pendingSave.current?.()
    },
    [],
  )

  function handleLimitInput(value: string) {
    setLimitInput(value)
    window.clearTimeout(saveTimer.current)
    pendingSave.current = null

    const nextLimit = amountOf(value)
    if (nextLimit === null) return

    pendingSave.current = () => {
      pendingSave.current = null
      lastSave.current = onLimitChange(categoryId, nextLimit).then((problem) => {
        // Refusé : on remontre le budget réellement enregistré.
        if (problem) setLimitInput(amountText(limit))
      })
    }
    saveTimer.current = window.setTimeout(() => pendingSave.current?.(), 700)
  }

  async function handleDelete() {
    setIsConfirmingDelete(false)
    setIsDeleting(true)
    // Une limite encore en route recréerait le budget juste après.
    window.clearTimeout(saveTimer.current)
    pendingSave.current = null
    await lastSave.current
    const problem = await onDelete(categoryId)
    if (!problem) return
    setLimitInput(amountText(limit))
    setIsDeleting(false)
  }

  return (
    <article className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between sm:gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <span className="text-3xl">{emoji}</span>
          </div>

          <div className="min-w-0">
            <h3 className="text-xl text-slate-950">
              {name}
            </h3>

            <p className="mt-1 text-sm leading-6 text-slate-500">
              {description}
            </p>
          </div>
        </div>

        {!isNextMonth && (
          <span
            className={`shrink-0 rounded-full border px-3 py-1 text-sm font-black ${statusClasses.badge}`}
          >
            {isSetAside ? (remaining > 0 ? 'En cours' : 'Atteint') : getBudgetStatusLabel(status)}
          </span>
        )}
      </div>

      {!isNextMonth && (
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-stone-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {isSetAside ? 'Mis de côté' : 'Dépensé'}
            </p>

            <p className="tabular mt-2 text-2xl font-black text-slate-950">
              {formatCurrency(spent)}
            </p>
          </div>

          <div className="rounded-2xl bg-stone-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {isSetAside ? 'Reste à verser' : 'Restant'}
            </p>

            <p
              className={`tabular mt-2 text-2xl font-black ${statusClasses.remaining}`}
            >
              {remaining >= 0 || isSetAside
                ? formatCurrency(Math.max(0, remaining))
                : formatOutflow(remaining)}
            </p>
          </div>
        </div>
      )}

      <div className="mt-5">
        <AmountSlider
          label="Budget du mois"
          value={limitInput}
          onChange={handleLimitInput}
          max={scale}
          marker={averageMarker(average)}
          hint={averageHint(average, isSetAside)}
        />
      </div>

      {!isNextMonth && (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="font-black text-slate-800">Progression</p>

            <p className="tabular shrink-0 font-black text-slate-500">{progressLabel}</p>
          </div>

          <div className="h-4 overflow-hidden rounded-full bg-stone-100">
            <div
              className={`h-full rounded-full ${statusClasses.bar} transition-[width] duration-500 ease-out`}
              style={{ width: `${Math.min(percentage, 100)}%` }}
            />
          </div>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            {isSetAside
              ? describeSavingBudget(remaining)
              : status === 'danger'
              ? `Budget dépassé de ${formatCurrency(
                  Math.abs(remaining),
                )}. Pensez à lever le pied sur cette catégorie le reste du mois.`
              : status === 'warning'
                ? `Il vous reste ${formatCurrency(
                    remaining,
                  )} pour finir le mois. Encore dans la limite, mais à surveiller.`
                : `Il vous reste ${formatCurrency(
                    remaining,
                  )} sur cette catégorie.`}
          </p>

          {spent > 0 && (
            <Link
              to={categoryMonthLink(categoryId, monthKey)}
              className="mt-2 inline-block text-sm font-bold text-emerald-700 underline underline-offset-2"
            >
              {isSetAside ? 'Voir ces versements' : 'Voir ces dépenses'}
            </Link>
          )}
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-stone-100 pt-4">
        <button
          type="button"
          onClick={() => setIsConfirmingDelete(true)}
          disabled={isDeleting}
          aria-label={`Supprimer ce budget\u00a0: ${name}`}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          <Trash2 className="h-4 w-4" />
          Supprimer ce budget
        </button>
      </div>

      {isConfirmingDelete && (
        <ConfirmActionModal
          eyebrow={`Budget de ${monthLabel}`}
          title={`Supprimer le budget ${name}\u00a0?`}
          description={`Seule la limite de ${formatCurrency(limit)} est supprimée. ${isSetAside ? 'Vos versements' : 'Vos dépenses'} et vos autres budgets ne changent pas.`}
          confirmLabel="Supprimer"
          icon={<Trash2 className="h-5 w-5" />}
          onCancel={() => setIsConfirmingDelete(false)}
          onConfirm={() => void handleDelete()}
        />
      )}
    </article>
  )
}
