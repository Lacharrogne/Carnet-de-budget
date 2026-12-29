import { useState, type FormEvent } from 'react'
import { Check, X } from 'lucide-react'
import { Link } from 'react-router'

import { useBudgetData } from '../../context/useBudgetData'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { useSaving } from '../../hooks/useSaving'
import { cents, parseAmount } from '../../lib/amounts'
import { clueLink, findGapClues, gapWithBank, type GapClue } from '../../lib/balanceCheck'
import { getCurrency } from '../../lib/currencyPreference'
import { categoriesFor } from '../../lib/movementCategories'
import { getDuePayments, toDateKey } from '../../lib/recurringDue'
import { createTransactionId } from '../../lib/transactionEffects'
import type { Account, BudgetCategoryId } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import { CategoryPills } from '../ui/ChoicePills'

const dayLabel = (dateKey: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
    .format(new Date(`${dateKey}T12:00:00`))
    .replace(/^1 /, '1er ')

function ClueLine({ clue, accountId }: { clue: GapClue; accountId: string }) {
  const amount = formatCurrency(clue.amount)
  if (clue.kind === 'due') {
    return (
      <>
        <p className="text-sm leading-6 text-slate-700">
          {clue.titles.length === 1
            ? `« ${clue.titles[0]} » (${amount}) devait passer et n’est pas encore noté.`
            : `${clue.titles.join(', ')} devaient passer et ne sont pas encore notés : ${amount} en tout.`}
        </p>
        <Link to="/abonnements" className="text-sm font-black text-emerald-700 underline">
          Voir les échéances
        </Link>
      </>
    )
  }

  const sentence = {
    double: `« ${clue.title} » (${amount}) est peut-être noté deux fois${
      clue.kind === 'double' && clue.otherDate !== clue.date
        ? `, le ${dayLabel(clue.otherDate)} et le ${dayLabel(clue.date)}.`
        : `, le ${dayLabel(clue.date)}.`
    }`,
    reversed: `« ${clue.title} » (${amount}, le ${dayLabel(clue.date)}) est noté en ${
      clue.kind === 'reversed' && clue.type === 'income' ? 'revenu, c’était peut-être une dépense.' : 'dépense, c’était peut-être un revenu.'
    }`,
    pending: `« ${clue.title} » (${amount}, le ${dayLabel(clue.date)}) n’est peut-être pas encore passé à la banque. Dans ce cas, il n’y a rien à corriger.`,
  }[clue.kind]

  return (
    <>
      <p className="text-sm leading-6 text-slate-700">{sentence}</p>
      <Link to={clueLink(accountId, clue)} className="text-sm font-black text-emerald-700 underline">
        Voir dans les transactions
      </Link>
    </>
  )
}

/** Compare le solde du carnet à celui de la banque, cherche d'où vient l'écart, puis le note. */
export function BalanceCheckModal({ account, onClose }: { account: Account; onClose: () => void }) {
  const {
    transactions, recurringPayments, isCopy, waitingCount, addTransaction, updateAccountBalance,
  } = useBudgetData()
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)
  const { isSaving, save } = useSaving()
  const [typed, setTyped] = useState('')
  // Le clavier à chiffres des téléphones n'a pas toujours de signe moins.
  const [isOverdrawn, setIsOverdrawn] = useState(account.balance < 0)
  const [title, setTitle] = useState('Écart avec la banque')
  const [category, setCategory] = useState<BudgetCategoryId>('other')
  const [error, setError] = useState('')

  const amount = typed.trim() ? parseAmount(typed) : NaN
  const isReadable = Number.isFinite(amount)
  const bankBalance = isOverdrawn ? -Math.abs(amount) : amount
  const gap = isReadable ? gapWithBank(bankBalance, account.balance) : 0
  const today = toDateKey(new Date())
  const clues = findGapClues({
    accountId: account.id,
    gap,
    transactions,
    due: gap === 0 ? [] : getDuePayments(recurringPayments, transactions, today),
    today,
  })
  // Le solde affiché n'est pas celui de la base : l'écart serait faux.
  const isStale = isCopy || waitingCount > 0
  const missing = formatCurrency(Math.abs(gap))

  async function noteGap(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (gap === 0 || isStale) return
    if (!title.trim()) return setError('Ajoutez un nom pour ce mouvement.')
    const isSaved = await save(
      () =>
        addTransaction({
          id: createTransactionId(),
          title: title.trim(),
          amount: Math.abs(gap),
          type: gap < 0 ? 'expense' : 'income',
          category,
          accountId: account.id,
          date: today,
        }),
      setError,
    )
    if (isSaved) onClose()
  }

  async function correctOnly() {
    if (await save(() => updateAccountBalance(account.id, account.balance, cents(bankBalance)), setError)) onClose()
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
        aria-labelledby="balance-check-title"
        tabIndex={-1}
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white shadow-lg"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 p-5">
          <div className="min-w-0">
            <p className="pop-eyebrow break-words">{account.name}</p>
            <h2 id="balance-check-title" className="mt-1 text-2xl text-slate-950">
              Comparer avec la banque
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Dans le carnet : <span className="tabular font-black text-slate-900">{formatCurrency(account.balance)}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-stone-100 p-3 text-slate-500 transition hover:bg-stone-200 hover:text-slate-950"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={noteGap} className="space-y-5 p-5">
          <div>
            <label className="block">
              <span className="text-sm font-bold text-slate-700">
                Solde affiché par votre banque ({getCurrency().symbol})
              </span>
              <input
                value={typed}
                onChange={(event) => {
                  setTyped(event.target.value)
                  setError('')
                  if (event.target.value.trim().startsWith('-')) setIsOverdrawn(true)
                }}
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ex : 1 250,40"
                className="pop-field tabular mt-2"
              />
            </label>
            <label className="mt-3 flex min-h-10 items-center gap-3 text-sm font-bold text-slate-700">
              <input
                type="checkbox"
                checked={isOverdrawn}
                onChange={(event) => setIsOverdrawn(event.target.checked)}
                className="h-5 w-5 accent-emerald-600"
              />
              Le compte est à découvert
            </label>
          </div>

          {typed.trim() && !isReadable && (
            <p className="text-sm font-bold text-rose-700">Ce montant n’est pas lisible.</p>
          )}

          {isStale && (
            <p className="rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              Le solde du carnet n’est pas à jour sans réseau. Réessayez une fois la connexion revenue.
            </p>
          )}

          {!isStale && isReadable && gap === 0 && (
            <p role="status" className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-sm font-black text-emerald-800">
              <Check className="h-5 w-5 shrink-0" />
              Les deux soldes sont identiques.
            </p>
          )}

          {!isStale && gap !== 0 && (
            <>
              <div role="status" className="rounded-2xl bg-amber-50 p-4">
                <p className="text-lg font-black text-slate-950">Écart de {missing}</p>
                <p className="mt-1 text-sm leading-6 text-slate-700">
                  {gap < 0
                    ? 'Votre banque affiche moins que le carnet : une dépense n’est sans doute pas notée.'
                    : 'Votre banque affiche plus que le carnet : un revenu manque, ou une dépense notée n’est pas passée.'}
                </p>
              </div>

              {clues.length > 0 && (
                <div>
                  <h3 className="text-base text-slate-950">D’où ça peut venir</h3>
                  <ul className="mt-2 grid grid-cols-1 gap-2">
                    {clues.map((clue) => (
                      <li key={clue.kind} className="break-words rounded-2xl bg-stone-50 p-4">
                        <ClueLine clue={clue} accountId={account.id} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-4 border-t border-stone-100 pt-5">
                <h3 className="text-base text-slate-950">
                  {gap < 0 ? 'Noter la dépense manquante' : 'Noter l’argent reçu'}
                </h3>
                <label className="block">
                  <span className="text-sm font-bold text-slate-700">Nom</span>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={120}
                    className="pop-field mt-2"
                  />
                </label>
                <CategoryPills
                  categories={categoriesFor(gap < 0 ? 'expense' : 'income', { keep: gap < 0 ? undefined : category })}
                  value={category}
                  onChange={setCategory}
                />
              </div>
            </>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700"
            >
              {error}
            </div>
          )}

          {!isStale && gap !== 0 && (
            <div className="grid grid-cols-1 gap-3 border-t border-stone-100 pt-5">
              <button type="submit" disabled={isSaving} className="pop-btn pop-btn-primary">
                {isSaving ? 'Enregistrement…' : `Noter ${gap < 0 ? '-' : '+'}${missing}`}
              </button>
              <button type="button" disabled={isSaving} onClick={correctOnly} className="pop-btn pop-btn-secondary">
                Corriger le solde sans rien noter
              </button>
              <p className="text-sm leading-6 text-slate-600">
                Sans mouvement noté, l’écart ne comptera ni dans vos dépenses ni dans vos statistiques.
              </p>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
