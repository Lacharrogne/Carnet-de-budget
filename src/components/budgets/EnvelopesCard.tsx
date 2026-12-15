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
  /** Crée l'enveloppe ; en cas d'échec, le contexte affiche lui-même son bandeau d'erreur. */
  onAddBudget: (budget: MonthlyBudget) => void | Promise<void>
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
  onAddBudget,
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
    try {
      for (const budget of toCopy) {
        await onAddBudget(budget)
      }
    } catch {
      setMessage('La reprise n’a pas abouti. Réessayez dans un instant.')
    } finally {
      setCopying(false)
    }
  }

  if (summary.source === 'none' && toCopy.length === 0) return null

  const isOver = summary.toAssign < 0
  const isBalanced = Math.abs(summary.toAssign) < 0.005

  return (
    <section className="rounded-[2rem] border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-amber-50 p-6 shadow-sm">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Méthode des enveloppes</p>
            {summary.source === 'none' ? (
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-950">
                Donnez un rôle à chaque euro
              </h2>
            ) : (
              <>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-950">
                  {isBalanced
                    ? 'Chaque euro a son enveloppe 🎉'
                    : isOver
                      ? `${formatCurrency(-summary.toAssign)} de trop dans les enveloppes`
                      : `${formatCurrency(summary.toAssign)} à répartir`}
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {summary.source === 'received' ? 'Revenus encaissés' : 'Revenus prévus (récurrents)'} :{' '}
                  {formatCurrency(summary.income)} · dans les enveloppes : {formatCurrency(summary.assigned)}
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
          <button
            type="button"
            onClick={() => void copyPreviousEnvelopes()}
            disabled={copying}
            className="flex w-fit shrink-0 items-center gap-2 rounded-full bg-emerald-950 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-emerald-900 disabled:opacity-60"
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            {copying ? 'Reprise…' : `Reprendre les ${toCopy.length} enveloppe${toCopy.length > 1 ? 's' : ''} de ${previousLabel}`}
          </button>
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
