import type { InvestmentType } from '../../types/investment'
import { formatCurrency } from '../../utils/formatCurrency'

export type AllocationSegment = {
  type: InvestmentType
  label: string
  amount: number
  color: string
}

export function AllocationDonut({
  segments,
  totalLabel,
}: {
  segments: AllocationSegment[]
  totalLabel: string
}) {
  const total = segments.reduce((sum, segment) => sum + segment.amount, 0)
  const size = 176
  const strokeWidth = 22
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const gap = segments.length > 1 ? 3 : 0

  let offset = 0

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label="Répartition du portefeuille par type d'actif"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#ece6f2"
            strokeWidth={strokeWidth}
          />

          {total > 0 &&
            segments.map((segment) => {
              const segmentLength = (segment.amount / total) * circumference
              const dash = Math.max(segmentLength - gap, 0.5)
              const circle = (
                <circle
                  key={segment.type}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                />
              )

              offset += segmentLength
              return circle
            })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[0.65rem] font-bold uppercase tracking-wide text-slate-500">
            Total
          </span>
          <span className="tabular text-lg font-black text-slate-950">
            {totalLabel}
          </span>
        </div>
      </div>

      <ul className="w-full space-y-2.5">
        {segments.map((segment) => {
          const percentage =
            total > 0 ? Math.round((segment.amount / total) * 100) : 0

          return (
            <li key={segment.type} className="flex items-center gap-3">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: segment.color }}
                aria-hidden="true"
              />

              <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-700">
                {segment.label}
              </span>

              <span className="tabular text-sm font-black text-slate-950">
                {formatCurrency(segment.amount)}
              </span>

              <span className="tabular w-9 text-right text-xs font-bold text-slate-500">
                {percentage}&nbsp;%
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
