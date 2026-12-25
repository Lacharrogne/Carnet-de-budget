import { useState, type PointerEvent } from 'react'

import { formatAxisMoney, moneyTicks, type SpendingPace } from '../../lib/chartData'
import { formatCurrency } from '../../utils/formatCurrency'
import { EXPENSE_COLOR, GRID, INK_SECONDARY, MUTED_COLOR } from './chartColors'
import ChartTooltip from './ChartTooltip'
import { useElementWidth } from './useElementWidth'

/**
 * Rythme des dépenses : le cumul du mois jour après jour (Tomate), face au
 * mois précédent (gris), avec le budget prévu en pointillés. Un trait
 * vertical suit le pointeur et donne les deux montants du jour.
 */

const PAD = { left: 52, right: 16, top: 20, bottom: 28 }

function linePath(values: number[], x: (day: number) => number, y: (value: number) => number) {
  return values.map((value, index) => `${index === 0 ? 'M' : 'L'} ${x(index + 1)} ${y(value)}`).join(' ')
}

export default function SpendingPaceChart({ pace, budget }: { pace: SpendingPace; budget?: number }) {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  const [hoverDay, setHoverDay] = useState<number | null>(null)
  const height = width < 480 ? 210 : 250

  const dataMax = Math.max(1, ...pace.current, ...pace.previous, budget ?? 0)
  const ticks = moneyTicks(dataMax, 3)
  const top = ticks[ticks.length - 1] || 1
  const plotWidth = width - PAD.left - PAD.right
  const plotHeight = height - PAD.top - PAD.bottom
  const x = (day: number) => PAD.left + ((day - 1) / Math.max(1, pace.days - 1)) * plotWidth
  const y = (value: number) => PAD.top + plotHeight - (value / top) * plotHeight

  const dayTicks = [1, 10, 20, pace.days]
  const lastX = x(pace.current.length)
  const lastY = y(pace.currentTotal)

  // Deux montants proches : l'un passe sous son trait pour rester lisibles.
  const isLate = pace.current.length > pace.days * 0.7
  const isTight =
    budget !== undefined && Math.abs(y(budget) - lastY) < 20 && (width < 480 || !isLate)
  const isUnderBudget = budget !== undefined && pace.currentTotal <= budget

  const handleMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - box.left - PAD.left) / plotWidth
    const day = Math.round(ratio * (pace.days - 1)) + 1
    setHoverDay(day >= 1 && day <= pace.days ? day : null)
  }

  const hoverCurrent = hoverDay !== null && hoverDay <= pace.current.length ? pace.current[hoverDay - 1] : null
  const hoverPrevious = hoverDay !== null && hoverDay <= pace.previous.length ? pace.previous[hoverDay - 1] : null

  return (
    <div ref={ref} className="relative w-full">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block w-full touch-pan-y"
        onPointerMove={handleMove}
        onPointerLeave={() => setHoverDay(null)}
        role="img"
        aria-label={`Dépenses cumulées : ${formatCurrency(pace.currentTotal)} ce mois-ci${
          pace.previousAtSameDay !== null ? `, contre ${formatCurrency(pace.previousAtSameDay)} à la même date le mois dernier` : ''
        }.`}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke={GRID} strokeWidth={1} />
            <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={12} fontWeight={700} className="fill-slate-600 tabular-nums">
              {formatAxisMoney(tick)}
            </text>
          </g>
        ))}
        {dayTicks.map((day, index) => (
          <text
            key={day}
            x={x(day)}
            y={height - 8}
            textAnchor={index === 0 ? 'start' : index === dayTicks.length - 1 ? 'end' : 'middle'}
            fontSize={12}
            fontWeight={700}
            className="fill-slate-600"
          >
            {day === 1 ? '1er' : day}
          </text>
        ))}

        {budget !== undefined && budget > 0 && (
          <g>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(budget)} y2={y(budget)} stroke={INK_SECONDARY} strokeWidth={1.5} strokeDasharray="6 4" />
            <text
              x={PAD.left + 6}
              y={y(budget) + (isTight && !isUnderBudget ? 17 : -7)}
              fontSize={12}
              fontWeight={800}
              className="fill-slate-700"
              paintOrder="stroke"
              stroke="#ffffff"
              strokeWidth={4}
            >
              Budget prévu · {formatAxisMoney(budget)}
            </text>
          </g>
        )}

        {pace.previous.length > 0 && (
          <path d={linePath(pace.previous, x, y)} fill="none" stroke={MUTED_COLOR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        )}
        {pace.current.length > 0 && (
          <>
            <path
              d={`${linePath(pace.current, x, y)} L ${lastX} ${y(0)} L ${x(1)} ${y(0)} Z`}
              fill={EXPENSE_COLOR}
              fillOpacity={0.1}
            />
            <path d={linePath(pace.current, x, y)} fill="none" stroke={EXPENSE_COLOR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={lastX} cy={lastY} r={5} fill={EXPENSE_COLOR} stroke="#ffffff" strokeWidth={2} />
            <text
              x={lastX + (isLate ? -10 : 10)}
              y={lastY + (isTight && isUnderBudget ? 20 : -10)}
              textAnchor={isLate ? 'end' : 'start'}
              fontSize={13}
              fontWeight={800}
              className="fill-slate-950 tabular-nums"
              paintOrder="stroke"
              stroke="#ffffff"
              strokeWidth={4}
            >
              {formatCurrency(pace.currentTotal)}
            </text>
          </>
        )}

        {hoverDay !== null && (
          <line x1={x(hoverDay)} x2={x(hoverDay)} y1={PAD.top} y2={PAD.top + plotHeight} stroke={INK_SECONDARY} strokeWidth={1} />
        )}
      </svg>

      {hoverDay !== null && (hoverCurrent !== null || hoverPrevious !== null) && (
        <ChartTooltip x={(x(hoverDay) / width) * 100} y={(PAD.top / height) * 100 + 4}>
          <p className="font-bold text-slate-600">Au {hoverDay === 1 ? '1er' : hoverDay}</p>
          {hoverCurrent !== null && (
            <p className="flex items-center gap-2">
              <span className="h-0.5 w-3 rounded" style={{ backgroundColor: EXPENSE_COLOR }} />
              <span className="tabular font-black text-slate-950">{formatCurrency(hoverCurrent)}</span>
              <span>ce mois</span>
            </p>
          )}
          {hoverPrevious !== null && (
            <p className="flex items-center gap-2">
              <span className="h-0.5 w-3 rounded" style={{ backgroundColor: MUTED_COLOR }} />
              <span className="tabular font-black text-slate-950">{formatCurrency(hoverPrevious)}</span>
              <span>mois dernier</span>
            </p>
          )}
        </ChartTooltip>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-bold text-slate-600">
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-4 rounded" style={{ backgroundColor: EXPENSE_COLOR }} aria-hidden="true" />
          Ce mois-ci
        </span>
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-4 rounded" style={{ backgroundColor: MUTED_COLOR }} aria-hidden="true" />
          Mois précédent
        </span>
      </div>
    </div>
  )
}
