import { useState } from 'react'
import { amountText, parseAmount } from '../../lib/amounts'
import { Pencil, Trash2 } from 'lucide-react'
import type { Investment } from '../../types/investment'
import { formatCurrency } from '../../utils/formatCurrency'
import {
  getInvestmentGain,
  getInvestmentReturn,
  getInvestmentTypeClasses,
  getInvestmentTypeLabel,
} from './investmentsHelpers'
import { getCurrency } from '../../lib/currencyPreference'

export function InvestmentCard({
  investment,
  onCurrentValueChange,
  onEditRequest,
  onDeleteRequest,
}: {
  investment: Investment
  onCurrentValueChange: (investmentId: string, currentValue: number) => void
  onEditRequest: (investment: Investment) => void
  onDeleteRequest: (investment: Investment) => void
}) {
  const [currentValueInput, setCurrentValueInput] = useState(
    amountText(investment.currentValue),
  )

  const gain = getInvestmentGain(investment)
  const returnPercentage = getInvestmentReturn(investment)
  const isPositive = gain >= 0
  const classes = getInvestmentTypeClasses(investment.type)

  function handleBlur() {
    const nextValue = parseAmount(currentValueInput)

    if (!Number.isFinite(nextValue) || nextValue < 0) {
      setCurrentValueInput(amountText(investment.currentValue))
      return
    }

    onCurrentValueChange(investment.id, nextValue)
  }

  function increaseValue() {
    const nextValue = investment.currentValue + 50
    setCurrentValueInput(amountText(nextValue))
    onCurrentValueChange(investment.id, nextValue)
  }

  function decreaseValue() {
    const nextValue = Math.max(investment.currentValue - 50, 0)
    setCurrentValueInput(amountText(nextValue))
    onCurrentValueChange(investment.id, nextValue)
  }

  return (
    <article className="bg-white transition hover:-translate-y-0.5 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div className={`rounded-3xl border p-4 text-3xl ${classes.card}`}>
            {investment.emoji}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-xl text-slate-950">
                {investment.title}
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-xs font-black ${classes.card}`}
              >
                {getInvestmentTypeLabel(investment.type)}
              </span>
            </div>

            <p className="mt-1 text-sm text-slate-500">
              {investment.platform || 'Plateforme non renseignée'}
            </p>

            {investment.note && (
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {investment.note}
              </p>
            )}
          </div>
        </div>

        <div className="text-left md:text-right">
          <p
            className={`tabular text-2xl font-black ${
              isPositive ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {isPositive ? '+' : '-'}
            {formatCurrency(Math.abs(gain))}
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

      <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Investi
          </p>

          <p className="tabular mt-2 text-xl font-black text-slate-950">
            {formatCurrency(investment.investedAmount)}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Valeur actuelle
          </p>

          <div className="mt-2 flex items-center gap-2">
            <input
              value={currentValueInput}
              onChange={(event) => setCurrentValueInput(event.target.value)}
              onBlur={handleBlur}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
              }}
              inputMode="decimal"
              aria-label={`Valeur actuelle de ${investment.title}`}
              className="tabular w-full bg-transparent text-xl font-black text-slate-950 outline-none"
            />

            <span className="font-black text-slate-500">{getCurrency().symbol}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Performance
          </p>

          <p
            className={`mt-2 text-xl font-black ${
              isPositive ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {isPositive ? '+' : ''}
            {returnPercentage}&nbsp;%
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={`Modifier ${investment.title}`}
          onClick={() => onEditRequest(investment)}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          <Pencil className="h-4 w-4" />
          Modifier
        </button>

        <button
          type="button"
          onClick={increaseValue}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          + 50 {getCurrency().symbol}
        </button>

        <button
          type="button"
          onClick={decreaseValue}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          - 50 {getCurrency().symbol}
        </button>

        <button
          type="button"
          aria-label={`Supprimer ${investment.title}`}
          onClick={() => onDeleteRequest(investment)}
          className="pop-btn pop-btn-danger pop-btn-sm"
        >
          <Trash2 className="h-4 w-4" />
          Supprimer
        </button>
      </div>
    </article>
  )
}
