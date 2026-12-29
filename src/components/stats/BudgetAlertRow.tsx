import { formatCurrency } from '../../utils/formatCurrency'

export function BudgetAlertRow({
  emoji,
  name,
  spent,
  limit,
  percentage,
  progressLabel,
  status,
}: {
  emoji: string
  name: string
  spent: number
  limit: number
  percentage: number
  progressLabel: string
  status: string
}) {
  const isDanger = status === 'danger'
  const isWarning = status === 'warning'

  return (
    <article className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
      <div className="mb-3 flex items-center justify-between gap-4">
        <div>
          <p className="font-black text-slate-950">
            {emoji} {name}
          </p>

          <p className="tabular mt-1 text-sm text-slate-500">
            {formatCurrency(spent)} / {formatCurrency(limit)}
          </p>
        </div>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-black ${
            isDanger
              ? 'bg-rose-50 text-rose-700'
              : isWarning
                ? 'bg-amber-50 text-amber-700'
                : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {progressLabel}
        </span>
      </div>

      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${
            isDanger
              ? 'bg-rose-500'
              : isWarning
                ? 'bg-amber-400'
                : 'bg-emerald-500'
          }`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>
    </article>
  )
}
