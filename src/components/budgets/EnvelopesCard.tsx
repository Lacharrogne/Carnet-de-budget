import { useState } from 'react'
import { Copy, Mail } from 'lucide-react'

import { getBudgetsToCopy, getPreviousMonthKey, getToAssign } from '../../lib/envelopes'
import { getMonthLabel } from '../../services/budgetStatsService'
import type { MonthlyBudget, RecurringPayment, Transaction } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'

type EnvelopesCardProps = {
  transactions: Transaction[]
  recurringPayments: RecurringPayment[]
  monthlyBudgets: MonthlyBudget[]
  monthKey: string
  /** On prépare le mois suivant : le mois repris est celui en cours. */
  isNextMonth: boolean
  onCopyBudgets: (monthKey: string, budgets: MonthlyBudget[]) => Promise<string>
}

/**
 * Méthode des enveloppes : « À répartir » (revenus − enveloppes) et reprise
 * en un geste des enveloppes du mois précédent.
 */
export default function EnvelopesCard({
  transactions,
  recurringPayments,
  monthlyBudgets,
  monthKey,
  isNextMonth,
  onCopyBudgets,
}: EnvelopesCardProps) {
  const [copying, setCopying] = useState(false)
  const [message, setMessage] = useState('')

  const summary = getToAssign(transactions, recurringPayments, monthlyBudgets, monthKey)
  const toCopy = getBudgetsToCopy(monthlyBudgets, monthKey)
  const previousLabel = getMonthLabel(getPreviousMonthKey(monthKey))
  const share = summary.income > 0 ? Math.min(100, Math.round((summary.assigned / summary.income) * 100)) : 0

  async function copyPreviousEnvelopes() {
    setCopying(true)
    setMessage('')
    setMessage(await onCopyBudgets(monthKey, toCopy))
    setCopying(false)
  }

  if (summary.source === 'none' && toCopy.length === 0) return null

  const isOver = summary.toAssign < 0
  const isBalanced = Math.abs(summary.toAssign) < 0.005

  return (
    <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Méthode des enveloppes</p>
            {summary.source === 'none' ? (
              <h2 className="mt-1 text-slate-950 text-2xl">
                Donnez un rôle à chaque euro
              </h2>
            ) : (
              <>
                <h2 className="mt-1 text-slate-950 text-2xl">
                  {isBalanced
                    ? 'Chaque euro a son enveloppe 🎉'
                    : isOver
                      ? `${formatCurrency(-summary.toAssign)} de trop dans les enveloppes`
                      : `${formatCurrency(summary.toAssign)} à répartir`}
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {summary.source === 'received' ? 'Revenus encaissés' : 'Revenus prévus (récurrents)'}&nbsp;:{' '}
                  {formatCurrency(summary.income)} · dans les enveloppes&nbsp;: {formatCurrency(summary.assigned)}
                  {isOver
                    ? '. Réduisez une enveloppe, ou attendez la prochaine rentrée d’argent.'
                    : !isBalanced
                      ? '. Créez ou augmentez une enveloppe (épargne comprise) pour que rien ne reste « sans rôle ».'
                      : '.'}
                </p>
              </>
            )}
          </div>
        </div>

        {toCopy.length > 0 && (
          <div className="shrink-0 md:max-w-xs">
            <button
              type="button"
              onClick={() => void copyPreviousEnvelopes()}
              disabled={copying}
              className="pop-btn pop-btn-primary w-full"
            >
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
              {copying ? 'Reprise…' : `Reprendre les budgets de ${isNextMonth ? 'ce mois' : previousLabel}`}
            </button>
            <p className="mt-2 text-center text-xs leading-5 text-slate-500">
              {isNextMonth ? `${previousLabel}\u00a0: ` : ''}
              {toCopy.length} {toCopy.length > 1 ? 'budgets à copier' : 'budget à copier'}, avec{' '}
              {toCopy.length > 1 ? 'leurs limites' : 'sa limite'}.
            </p>
          </div>
        )}
      </div>

      {summary.source !== 'none' && (
        <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-stone-200" role="progressbar" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100} aria-label="Part des revenus mise en enveloppes">
          <div className={`h-full rounded-full ${isOver ? 'bg-rose-500' : 'bg-emerald-600'}`} style={{ width: `${isOver ? 100 : share}%` }} />
        </div>
      )}

      {message && <p role="alert" className="mt-3 text-sm font-semibold text-rose-700">{message}</p>}
    </section>
  )
}
