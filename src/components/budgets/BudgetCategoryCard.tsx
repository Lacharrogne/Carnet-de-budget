import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import { categoryMonthLink } from '../../lib/movementFilter'
import { AmountSlider } from '../ui/AmountSlider'
import { amountOf, roundCeiling } from '../../lib/amounts'
import { type SpendingAverage } from '../../lib/spendingHabits'
import type { BudgetCategoryId } from '../../types/budget'
import { formatCurrency, formatOutflow } from '../../utils/formatCurrency'
import {
  getBudgetStatusClasses,
  getBudgetStatusLabel,
  averageMarker,
  averageHint,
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
  status,
  average,
  monthKey,
  isNextMonth,
  onLimitChange,
}: {
  categoryId: BudgetCategoryId
  emoji: string
  name: string
  description: string
  spent: number
  limit: number
  remaining: number
  percentage: number
  status: string
  average: SpendingAverage | null
  monthKey: string
  /** Mois pas encore commencé : seule la limite a un sens. */
  isNextMonth: boolean
  onLimitChange: (categoryId: BudgetCategoryId, value: number) => Promise<string>
}) {
  const statusClasses = getBudgetStatusClasses(status)
  const [limitInput, setLimitInput] = useState(String(limit))
  // Échelle fixée à l'ouverture : elle ne doit pas bouger sous le doigt.
  const [scale] = useState(() =>
    roundCeiling(Math.max(limit, spent, average?.amount ?? 0, 100) * 1.5),
  )

  // Le curseur envoie des dizaines de valeurs : on enregistre quand il se pose.
  const saveTimer = useRef<number | undefined>(undefined)
  const pendingSave = useRef<(() => void) | null>(null)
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
      void onLimitChange(categoryId, nextLimit).then((problem) => {
        // Refusé : on remontre le budget réellement enregistré.
        if (problem) setLimitInput(String(limit))
      })
    }
    saveTimer.current = window.setTimeout(() => pendingSave.current?.(), 700)
  }

  return (
    <article className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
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
            {getBudgetStatusLabel(status)}
          </span>
        )}
      </div>

      {!isNextMonth && (
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-stone-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Dépensé
            </p>

            <p className="tabular mt-2 text-2xl font-black text-slate-950">
              {formatCurrency(spent)}
            </p>
          </div>

          <div className="rounded-2xl bg-stone-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Restant
            </p>

            <p
              className={`tabular mt-2 text-2xl font-black ${statusClasses.remaining}`}
            >
              {remaining >= 0
                ? formatCurrency(remaining)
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
          hint={averageHint(average)}
        />
      </div>

      {!isNextMonth && (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="font-black text-slate-800">Progression du budget</p>

            <p className="tabular font-black text-slate-500">{percentage}&nbsp;%</p>
          </div>

          <div className="h-4 overflow-hidden rounded-full bg-stone-100">
            <div
              className={`h-full rounded-full ${statusClasses.bar} transition-[width] duration-500 ease-out`}
              style={{ width: `${Math.min(percentage, 100)}%` }}
            />
          </div>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            {status === 'danger'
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
              Voir ces dépenses
            </Link>
          )}
        </div>
      )}
    </article>
  )
}
