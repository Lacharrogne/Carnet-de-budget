import { useState } from 'react'

import { formatAxisMoney, moneyTicks } from '../../lib/chartData'
import type { MonthlyPoint } from '../stats/statsHelpers'
import { formatCurrency } from '../../utils/formatCurrency'
import { EXPENSE_COLOR, GRID, INCOME_COLOR } from './chartColors'
import ChartTooltip from './ChartTooltip'
import { useElementWidth } from './useElementWidth'
import { getCurrency } from '../../lib/currencyPreference'

/**
 * Revenus et dépenses des 6 derniers mois : deux colonnes fines par mois
 * (Pomme / Tomate), séparées d'un filet blanc, et le solde du mois en
 * dessous. Les montants exacts s'affichent au survol.
 */

const PAD = { left: 52, right: 8, top: 26, bottom: 46 }

function topRounded(x: number, y: number, width: number, height: number) {
  const r = Math.min(4, width / 2, height)
  return `M ${x} ${y + height} V ${y + r} Q ${x} ${y} ${x + r} ${y} H ${x + width - r} Q ${x + width} ${y} ${x + width} ${y + r} V ${y + height} Z`
}

export default function MonthlyFlowChart({ points }: { points: MonthlyPoint[] }) {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const height = width < 480 ? 230 : 260

  const dataMax = Math.max(1, ...points.flatMap((point) => [point.income, point.expenses]))
  const ticks = moneyTicks(dataMax, 3)
  const top = ticks[ticks.length - 1] || 1
  const plotWidth = width - PAD.left - PAD.right
  const plotHeight = height - PAD.top - PAD.bottom
  const slot = plotWidth / Math.max(1, points.length)
  const bar = Math.min(22, (slot - 10) / 2)
  const y = (value: number) => PAD.top + plotHeight - (value / top) * plotHeight
  const last = points.length - 1
  // Sur téléphone, « ▲ 3 778 € » déborderait sur le mois voisin.
  const isNarrow = slot < 62
  const netLabel = (net: number) => {
    const amount = formatAxisMoney(Math.abs(net))
    return isNarrow ? `${net >= 0 ? '+' : '−'}${amount.replace(` ${getCurrency().symbol}`, '')}` : `${net >= 0 ? '▲' : '▼'} ${amount}`
  }
  const hovered = active !== null ? points[active] : null

  return (
    <div ref={ref} className="relative mt-6 w-full" onPointerLeave={() => setActive(null)}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block w-full" role="img"
        aria-label={`Revenus et dépenses : ${points
          .map((point) => `${point.label} ${formatCurrency(point.income)} / ${formatCurrency(point.expenses)}`)
          .join(', ')}`}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke={GRID} strokeWidth={1} />
            <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={12} fontWeight={700} className="fill-slate-600 tabular-nums">
              {formatAxisMoney(tick)}
            </text>
          </g>
        ))}

        {points.map((point, index) => {
          const center = PAD.left + slot * index + slot / 2
          const incomeHeight = point.income > 0 ? Math.max(2, (point.income / top) * plotHeight) : 0
          const expenseHeight = point.expenses > 0 ? Math.max(2, (point.expenses / top) * plotHeight) : 0
          const net = point.income - point.expenses
          const isLast = index === last
          return (
            <g key={point.key} onPointerEnter={() => setActive(index)}>
              <rect x={PAD.left + slot * index} y={PAD.top} width={slot} height={plotHeight + 40} fill="transparent" />
              {active === index && (
                <rect x={PAD.left + slot * index + 2} y={PAD.top} width={slot - 4} height={plotHeight} rx={8} fill="#f3ede6" />
              )}
              {incomeHeight > 0 && (
                <path d={topRounded(center - bar - 1, y(0) - incomeHeight, bar, incomeHeight)} fill={INCOME_COLOR} />
              )}
              {expenseHeight > 0 && (
                <path d={topRounded(center + 1, y(0) - expenseHeight, bar, expenseHeight)} fill={EXPENSE_COLOR} />
              )}
              <text x={center} y={height - 26} textAnchor="middle" fontSize={12} fontWeight={isLast ? 800 : 700} className={`capitalize ${isLast ? 'fill-slate-950' : 'fill-slate-600'}`}>
                {point.label}
              </text>
              {(point.income > 0 || point.expenses > 0) && (
                <text
                  x={center}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={800}
                  className={net >= 0 ? 'fill-emerald-700 tabular-nums' : 'fill-rose-700 tabular-nums'}
                >
                  {netLabel(net)}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {hovered && active !== null && (
        <ChartTooltip x={((PAD.left + slot * active + slot / 2) / width) * 100} y={(PAD.top / height) * 100}>
          <p className="font-bold capitalize text-slate-600">{hovered.label}</p>
          <p className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: INCOME_COLOR }} />
            <span className="tabular font-black text-slate-950">{formatCurrency(hovered.income)}</span> revenus
          </p>
          <p className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: EXPENSE_COLOR }} />
            <span className="tabular font-black text-slate-950">{formatCurrency(hovered.expenses)}</span> dépenses
          </p>
        </ChartTooltip>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-semibold text-slate-600">
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-[4px]" style={{ backgroundColor: INCOME_COLOR }} aria-hidden="true" />
          Revenus
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-[4px]" style={{ backgroundColor: EXPENSE_COLOR }} aria-hidden="true" />
          Dépenses
        </span>
        <span className="text-xs">{isNarrow ? '+ / −' : '▲▼'} solde du mois</span>
      </div>
    </div>
  )
}
