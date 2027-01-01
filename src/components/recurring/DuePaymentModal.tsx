import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'

import { useDialogA11y } from '../../hooks/useDialogA11y'
import { useSaving } from '../../hooks/useSaving'
import { amountOf, amountText, roundCeiling } from '../../lib/amounts'
import { toDateKey, type DuePayment } from '../../lib/recurringDue'
import { formatCurrency } from '../../utils/formatCurrency'
import { AmountSlider } from '../ui/AmountSlider'

/** Confirmer une échéance dont le montant ou le jour a changé (électricité, prélèvement en retard). */
export function DuePaymentModal({
  due,
  accountName,
  onClose,
  onConfirm,
}: {
  due: DuePayment
  accountName: string
  onClose: () => void
  onConfirm: (changes: { amount: number; date: string }) => Promise<string>
}) {
  const { payment } = due
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)
  const { isSaving, save } = useSaving()
  const [amount, setAmount] = useState(amountText(payment.amount))
  const [date, setDate] = useState(due.dueDate)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = amountOf(amount)
    if (value === null || value <= 0) return setError('Ajoutez un montant valide, supérieur à 0.')
    if (!date) return setError('Choisissez le jour où c’est passé.')
    if (await save(() => onConfirm({ amount: value, date }), setError)) onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 md:items-center">
      <button
        type="button"
        aria-label="Fermer la fenêtre"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/40"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="due-modal-title"
        tabIndex={-1}
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-lg"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 p-5">
          <div>
            <p className="pop-eyebrow">{accountName}</p>
            <h2 id="due-modal-title" className="mt-1 text-2xl text-slate-950">
              {payment.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Seul ce mouvement change. La charge fixe reste à {formatCurrency(payment.amount)}.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-stone-100 p-3 text-slate-500 transition hover:bg-stone-200 hover:text-slate-950"
            aria-label="Fermer le formulaire"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          <AmountSlider
            label="Montant réel"
            value={amount}
            onChange={setAmount}
            max={roundCeiling(payment.amount * 2)}
            marker={{ value: payment.amount, label: 'Prévu' }}
          />

          <label className="block">
            <span className="text-sm font-bold text-slate-700">Jour où c’est passé</span>
            <input
              type="date"
              value={date}
              max={toDateKey(new Date())}
              onChange={(event) => setDate(event.target.value)}
              className="pop-field mt-2"
            />
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 md:flex-row md:justify-end">
            <button type="button" onClick={onClose} className="pop-btn pop-btn-secondary">
              Annuler
            </button>
            <button type="submit" disabled={isSaving} className="pop-btn pop-btn-primary">
              {isSaving ? 'Enregistrement…' : 'Noter ce mouvement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
