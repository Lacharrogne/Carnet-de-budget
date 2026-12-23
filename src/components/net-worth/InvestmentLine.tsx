import type { Investment } from '../../types/investment'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  getInvestmentGain,
  getInvestmentReturn,
  getInvestmentTypeLabel,
} from '../investments/investmentsHelpers'

export function InvestmentLine({
  investment,
  totalInvestments,
}: {
  investment: Investment
  totalInvestments: number
}) {
  const percentage =
    totalInvestments > 0
      ? Math.round((investment.currentValue / totalInvestments) * 100)
      : 0

  const gain = getInvestmentGain(investment)
  const returnPercentage = getInvestmentReturn(investment)
  const isPositive = gain >= 0

  return (
    <article className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-3">
            <span className="text-xl">{investment.emoji}</span>
          </div>

          <div className="min-w-0">
            <p className="truncate font-black text-slate-950">
              {investment.title}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {getInvestmentTypeLabel(investment.type)} · {percentage}&nbsp;% du
              portefeuille
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="tabular font-black text-slate-950">
            {formatCurrency(investment.currentValue)}
          </p>

          <p
            className={`mt-1 text-sm font-black ${
              isPositive ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {isPositive ? '+' : ''}
            {returnPercentage}&nbsp;%
          </p>
        </div>
      </div>
    </article>
  )
}
