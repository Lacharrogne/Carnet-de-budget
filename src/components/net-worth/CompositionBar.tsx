import { formatCurrency } from '../../utils/formatCurrency'

export function CompositionBar({
  label,
  value,
  total,
  colorClass,
}: {
  label: string
  value: number
  total: number
  colorClass: string
}) {
  const percentage = total > 0 ? Math.round((value / total) * 100) : 0

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4">
        <p className="font-black text-slate-800">{label}</p>

        <p className="tabular font-black text-slate-500">
          {formatCurrency(value)} · {percentage}&nbsp;%
        </p>
      </div>

      <div className="h-5 overflow-hidden rounded-full bg-stone-100">
        <div
          className={`h-full rounded-full ${colorClass}`}
          style={{ width: `${Math.max(percentage, value > 0 ? 4 : 0)}%` }}
        />
      </div>
    </div>
  )
}
