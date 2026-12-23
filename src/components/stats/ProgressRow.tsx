import { getPercentage, getBarWidth } from './statsHelpers'

export function ProgressRow({
  label,
  value,
  total,
  amountLabel,
  colorClass,
}: {
  label: string
  value: number
  total: number
  amountLabel: string
  colorClass: string
}) {
  const percentage = getPercentage(value, total)

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4">
        <p className="font-black text-slate-800">{label}</p>

        <p className="text-sm font-black text-slate-500">
          {amountLabel} · {percentage}&nbsp;%
        </p>
      </div>

      <div className="h-4 overflow-hidden rounded-full bg-stone-100">
        <div
          className={`h-full rounded-full ${colorClass}`}
          style={{ width: `${getBarWidth(value, total)}%` }}
        />
      </div>
    </div>
  )
}
