import { useState } from 'react'

import type { SpendingCalendar, SpendingDay } from '../../lib/chartData'
import { formatCurrency } from '../../utils/formatCurrency'
import { EXPENSE_RAMP } from './chartColors'
import ChartTooltip from './ChartTooltip'

/**
 * Calendrier des dépenses du mois : plus la case est orangée, plus la
 * journée a coûté (par rapport aux autres jours du mois). Les jours sans
 * dépense restent clairs : c'est aussi une bonne nouvelle à voir.
 */

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

function amountLabel({ amount, count }: SpendingDay) {
  if (amount < 0) return `${formatCurrency(-amount)} remboursés`
  return amount > 0 || count > 0 ? formatCurrency(amount) : 'Aucune dépense'
}

export default function SpendingCalendarChart({
  calendar,
  monthKey,
}: {
  calendar: SpendingCalendar
  monthKey: string
}) {
  const [active, setActive] = useState<{ week: number; day: number } | null>(null)
  const [year, month] = monthKey.split('-').map(Number)
  const hovered = active ? calendar.weeks[active.week][active.day] : null
  const rows = calendar.weeks.length

  const dateLabel = (day: number) =>
    new Date(year, month - 1, day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-900 bg-emerald-50 px-4 py-3">
          <p className="text-xs font-bold text-slate-600">Jours sans dépense</p>
          <p className="mt-1 text-2xl font-black text-slate-950">{calendar.noSpendDays}</p>
        </div>
        <div className="rounded-2xl border border-slate-900 bg-stone-50 px-4 py-3">
          <p className="text-xs font-bold text-slate-600">Plus grosse journée</p>
          <p className="tabular mt-1 truncate text-2xl font-black text-slate-950">
            {calendar.biggestDay ? formatCurrency(calendar.biggestDay.amount) : '—'}
          </p>
        </div>
      </div>

      <div className="relative mx-auto mt-5 max-w-[420px]" onPointerLeave={() => setActive(null)}>
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-slate-600" aria-hidden="true">
          {WEEKDAYS.map((label, index) => (
            <span key={index}>{label}</span>
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-1.5">
          {calendar.weeks.map((week, weekIndex) =>
            week.map((day, dayIndex) =>
              day ? (
                <span
                  key={day.day}
                  onPointerEnter={() => !day.isFuture && setActive({ week: weekIndex, day: dayIndex })}
                  aria-label={
                    day.isFuture
                      ? undefined
                      : `${dateLabel(day.day)} : ${amountLabel(day)}`
                  }
                  className={`flex aspect-square items-center justify-center rounded-[6px] text-xs font-bold tabular-nums transition-transform ${
                    day.isFuture ? 'border border-dashed border-stone-300 text-stone-500' : 'text-slate-900 hover:scale-105'
                  }`}
                  style={day.isFuture ? undefined : { backgroundColor: EXPENSE_RAMP[day.level] }}
                >
                  {day.day}
                </span>
              ) : (
                <span key={`vide-${weekIndex}-${dayIndex}`} />
              ),
            ),
          )}
        </div>

        {hovered && active && (
          <ChartTooltip x={((active.day + 0.5) / 7) * 100} y={((active.week + 0.6) / (rows + 0.6)) * 100}>
            <p className="tabular text-sm font-black text-slate-950">
              {amountLabel(hovered)}
            </p>
            <p className="first-letter:uppercase">{dateLabel(hovered.day)}</p>
            {hovered.count > 1 && <p>{hovered.count} dépenses</p>}
          </ChartTooltip>
        )}
      </div>

      <div className="mt-4 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-600">
        <span>Rien</span>
        {EXPENSE_RAMP.map((color) => (
          <span key={color} className="inline-block h-3.5 w-3.5 rounded-[4px]" style={{ backgroundColor: color }} aria-hidden="true" />
        ))}
        <span>Grosse journée</span>
      </div>
    </div>
  )
}
