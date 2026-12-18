import { useState } from 'react'

import { getCategoryById } from '../../services/budgetStatsService'
import type { CategoryShare } from '../../lib/chartData'
import { formatCurrency } from '../../utils/formatCurrency'
import { seriesColor, seriesText } from './chartColors'
import ChartTooltip from './ChartTooltip'

/**
 * Où part l'argent du mois, d'un coup d'œil : une barre découpée par
 * catégorie (pourcentage dans les blocs assez larges) et sa légende chiffrée.
 * Chaque catégorie garde sa couleur d'un mois à l'autre.
 */

const MIN_SHARE_FOR_LABEL = 0.09
const percent = (share: number) => `${Math.round(share * 100)}\u00a0%`

function labelOf(item: CategoryShare) {
  if (item.id === 'autres') return { emoji: '➕', name: `Autres (${item.grouped ?? 0})` }
  const category = getCategoryById(item.id)
  return { emoji: category.emoji, name: category.name }
}

export default function CategoryMixBar({ mix }: { mix: CategoryShare[] }) {
  const [active, setActive] = useState<number | null>(null)
  if (mix.length === 0) return null

  const centers = mix.map(
    (item, index) => (mix.slice(0, index).reduce((sum, previous) => sum + previous.share, 0) + item.share / 2) * 100,
  )
  const hovered = active !== null ? mix[active] : null

  return (
    <div>
      <div className="relative" onPointerLeave={() => setActive(null)}>
        <div
          className="flex h-7 w-full gap-[2px] rounded-[6px] bg-white"
          role="img"
          aria-label={`Dépenses par catégorie : ${mix
            .map((item) => `${labelOf(item).name} ${percent(item.share)} (${formatCurrency(item.amount)})`)
            .join(', ')}`}
        >
          {mix.map((item, index) => (
            <div
              key={item.id}
              onPointerEnter={() => setActive(index)}
              className="flex min-w-[4px] items-center overflow-hidden rounded-[4px] px-2 transition-opacity hover:opacity-85"
              style={{ flexGrow: item.share, flexBasis: 0, backgroundColor: seriesColor(item.slot) }}
            >
              {item.share >= MIN_SHARE_FOR_LABEL && (
                <span className="whitespace-nowrap text-xs font-black" style={{ color: seriesText(item.slot) }}>
                  {percent(item.share)}
                </span>
              )}
            </div>
          ))}
        </div>

        {hovered && active !== null && (
          <ChartTooltip x={centers[active]} y={0}>
            <p className="tabular text-sm font-black text-slate-950">{formatCurrency(hovered.amount)}</p>
            <p>
              {labelOf(hovered).emoji} {labelOf(hovered).name} · {percent(hovered.share)}
            </p>
          </ChartTooltip>
        )}
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-2">
        {mix.map((item) => {
          const label = labelOf(item)
          return (
            <li key={item.id} className="flex items-center gap-2 text-sm">
              <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ backgroundColor: seriesColor(item.slot) }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate font-bold text-slate-900">
                {label.emoji} {label.name}
              </span>
              <span className="tabular shrink-0 font-semibold text-slate-600">
                {formatCurrency(item.amount)}
                {item.share < MIN_SHARE_FOR_LABEL ? ` · ${percent(item.share)}` : ''}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
