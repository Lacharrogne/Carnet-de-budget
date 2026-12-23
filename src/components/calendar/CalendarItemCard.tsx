import {
  type CalendarItem,
  getCategoryById,
  getShortDateLabel,
  getAmountColorClass,
  getAmountLabel,
} from './calendarHelpers'

export function CalendarItemCard({
  item,
  compact = false,
}: {
  item: CalendarItem
  compact?: boolean
}) {
  const category = getCategoryById(item.category)
  const isIncome = item.type === 'income'
  const isTransfer = item.type === 'transfer'

  return (
    <article
      className={`rounded-2xl border border-stone-100 bg-stone-50 ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div
            className={`flex shrink-0 items-center justify-center rounded-2xl border ${
              isIncome
                ? 'border-emerald-100 bg-emerald-50'
                : isTransfer
                  ? 'border-blue-100 bg-blue-50'
                  : item.isRecurring
                    ? 'border-amber-100 bg-amber-50'
                    : 'border-rose-100 bg-rose-50'
            } ${compact ? 'h-12 w-12' : 'h-16 w-16'}`}
          >
            <span className={compact ? 'text-xl' : 'text-2xl'}>
              {isTransfer ? '↔️' : item.isRecurring ? '🔁' : category.emoji}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-slate-950">
                {item.title}
              </h3>

              {item.isRecurring && (
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-700">
                  Récurrent
                </span>
              )}

              {isTransfer && (
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-black text-blue-700">
                  Virement
                </span>
              )}
            </div>

            <p className="mt-1 text-sm text-slate-500">
              {item.label}
              {compact ? '' : ` · ${getShortDateLabel(item.dateKey)}`}
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className={`tabular font-black ${getAmountColorClass(item.type)}`}>
            {getAmountLabel(item)}
          </p>

          {!compact && (
            <p className="mt-1 text-xs font-bold uppercase tracking-wide text-slate-500">
              {item.label}
            </p>
          )}
        </div>
      </div>
    </article>
  )
}
