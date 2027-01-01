import { useState } from 'react'
import { CalendarCheck, Check } from 'lucide-react'

import { useBudgetData } from '../../context/useBudgetData'
import { useDemoMode } from '../../context/DemoModeContext'
import { useSaving } from '../../hooks/useSaving'
import { getDuePayments, toDateKey, type DuePayment } from '../../lib/recurringDue'
import { isMonthly } from '../../lib/recurringFrequency'
import { getCategoryById } from '../../services/budgetStatsService'
import type { RecurringPayment } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import { SectionHeader } from '../ui/SectionHeader'
import { DuePaymentModal } from './DuePaymentModal'

const SHOWN_AT_FIRST = 4

const dayLabel = (dateKey: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
    .format(new Date(`${dateKey}T12:00:00`))
    .replace(/^1 /, '1er ')
const signed = ({ payment }: DuePayment) =>
  `${payment.type === 'income' ? '+' : '-'}${formatCurrency(payment.amount)}`

/** Charges et revenus fixes dont le jour est passé : un appui note le mouvement. */
export function DuePayments({ payments }: { payments: RecurringPayment[] }) {
  const { accounts, transactions, confirmRecurringPayment, skipRecurringPayment } = useBudgetData()
  const { isSaving, save } = useSaving()
  const { isDemo } = useDemoMode()
  const [toAdjust, setToAdjust] = useState<DuePayment | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')

  const due = getDuePayments(payments, transactions, toDateKey(new Date()))
  // « Tout noter » laisse de côté ce qui est peut-être déjà noté.
  const certain = due.filter((item) => !item.lookalike)
  const shown = showAll || due.length === SHOWN_AT_FIRST + 1 ? due : due.slice(0, SHOWN_AT_FIRST)
  const accountName = (id: string) => accounts.find((account) => account.id === id)?.name ?? 'Compte inconnu'

  if (due.length === 0) {
    return (
      <p role="status" className={message ? 'text-sm font-bold text-emerald-700' : 'sr-only'}>
        {message}
      </p>
    )
  }

  async function run(action: () => Promise<string>, done: string) {
    setProblem('')
    setMessage('')
    // En démo, rien n'est noté : une fenêtre l'explique déjà.
    if ((await save(action, setProblem)) && !isDemo) setMessage(done)
  }

  const confirm = (item: DuePayment) =>
    run(
      () => confirmRecurringPayment(item.payment.id, item.dueDate),
      `${item.payment.title} : ${signed(item)} noté sur ${accountName(item.payment.accountId)}.`,
    )

  const confirmAll = () =>
    run(async () => {
      // L'une après l'autre : chaque solde repart du précédent.
      for (const item of certain) {
        const failure = await confirmRecurringPayment(item.payment.id, item.dueDate)
        if (failure) return failure
      }
      return ''
    }, `${certain.length} mouvements notés.`)

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm md:p-6">
      <SectionHeader
        eyebrow="À confirmer"
        title="C’est passé sur votre compte ?"
        icon={<CalendarCheck className="h-5 w-5" />}
      />

      <ul className="mt-5 grid grid-cols-1 gap-3">
        {shown.map((item) => {
          const { payment, lookalike } = item
          return (
            <li key={payment.id} className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span aria-hidden="true" className="text-2xl">
                    {getCategoryById(payment.category).emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-black text-slate-950">{payment.title}</p>
                    <p className="text-sm text-slate-600">
                      {dayLabel(item.dueDate)} · {accountName(payment.accountId)}
                      {item.laterCount > 0 && ` · puis ${item.laterCount} autre${item.laterCount > 1 ? 's' : ''} ${isMonthly(payment) ? 'mois' : `échéance${item.laterCount > 1 ? 's' : ''}`}`}
                    </p>
                    {lookalike && (
                      <p className="mt-1 text-sm font-bold text-slate-700">
                        Est-ce «&nbsp;{lookalike.title}&nbsp;», {formatCurrency(lookalike.amount)}, noté le{' '}
                        {dayLabel(lookalike.date)}&nbsp;?
                      </p>
                    )}
                  </div>
                  <p
                    className={`tabular shrink-0 text-lg font-black ${
                      payment.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {signed(item)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:justify-end">
                  {lookalike ? (
                    <>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          run(
                            () => skipRecurringPayment(payment.id, item.dueDate),
                            `${payment.title} : déjà noté, rien n’a été ajouté.`,
                          )
                        }
                        className="pop-btn pop-btn-primary pop-btn-sm"
                      >
                        Oui, déjà noté
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => confirm(item)}
                        className="pop-btn pop-btn-secondary pop-btn-sm"
                      >
                        Non, le noter
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => confirm(item)}
                        aria-label={`${payment.title} : c’est ${payment.type === 'income' ? 'reçu' : 'passé'}`}
                        className="pop-btn pop-btn-primary pop-btn-sm col-span-2"
                      >
                        <Check className="h-4 w-4" />
                        {payment.type === 'income' ? 'C’est reçu' : 'C’est passé'}
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => setToAdjust(item)}
                        className="pop-btn pop-btn-secondary pop-btn-sm"
                      >
                        Autre montant
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          run(
                            () => skipRecurringPayment(payment.id, item.dueDate),
                            `${payment.title} : passé pour ${isMonthly(payment) ? 'ce mois' : 'cette fois'}, rien n’a été ajouté.`,
                          )
                        }
                        className="pop-btn pop-btn-secondary pop-btn-sm"
                      >
                        {isMonthly(payment) ? 'Pas ce mois-ci' : 'Pas cette fois'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {(due.length > shown.length || certain.length > 1) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {certain.length > 1 && (
            <button
              type="button"
              disabled={isSaving}
              onClick={confirmAll}
              className="pop-btn pop-btn-soft pop-btn-sm"
            >
              {isSaving ? 'Enregistrement…' : `Noter les ${certain.length} d’un coup`}
            </button>
          )}
          {due.length > shown.length && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="pop-btn pop-btn-secondary pop-btn-sm"
            >
              Voir les {due.length - shown.length} autres
            </button>
          )}
        </div>
      )}

      {problem && (
        <p role="alert" className="mt-4 text-sm font-bold text-rose-700">
          {problem}
        </p>
      )}
      <p role="status" className={message ? 'mt-4 text-sm font-bold text-emerald-700' : 'sr-only'}>
        {message}
      </p>

      {toAdjust && (
        <DuePaymentModal
          due={toAdjust}
          accountName={accountName(toAdjust.payment.accountId)}
          onClose={() => setToAdjust(null)}
          onConfirm={(changes) => confirmRecurringPayment(toAdjust.payment.id, toAdjust.dueDate, changes)}
        />
      )}
    </section>
  )
}
