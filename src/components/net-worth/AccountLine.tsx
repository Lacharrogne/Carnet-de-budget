import type { Account } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import { getAccountTypeLabel } from './netWorthHelpers'

export function AccountLine({
  account,
  totalLiquidAssets,
}: {
  account: Account
  totalLiquidAssets: number
}) {
  const percentage =
    totalLiquidAssets > 0
      ? Math.round((account.balance / totalLiquidAssets) * 100)
      : 0

  return (
    <article className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`rounded-2xl border p-3 ${account.colorClass}`}>
            <span className="text-xl">{account.emoji}</span>
          </div>

          <div className="min-w-0">
            <p className="truncate font-black text-slate-950">
              {account.name}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {getAccountTypeLabel(account.type)} · {percentage}&nbsp;%
            </p>
          </div>
        </div>

        <p className="tabular font-black text-slate-950">
          {formatCurrency(account.balance)}
        </p>
      </div>
    </article>
  )
}
