import { Archive, Pencil, Scale, Trash2 } from 'lucide-react'
import type { Account } from '../../types/budget'
import {
  getAccountTypeLabel,
  getAccountTypeIcon,
  getAccountTypeStyle,
} from './accountsHelpers'
import { formatCurrency } from '../../utils/formatCurrency'

export function AccountCard({
  account,
  transactionCount,
  recurringPaymentCount,
  lastTransactionTitle,
  onCheckRequest,
  onEditRequest,
  onDeleteRequest,
  onCloseRequest,
}: {
  account: Account
  transactionCount: number
  recurringPaymentCount: number
  lastTransactionTitle?: string
  onCheckRequest: (account: Account) => void
  onEditRequest: (account: Account) => void
  onDeleteRequest: (account: Account) => void
  /** Absent tant que la base ne connaît pas la clôture. */
  onCloseRequest?: (account: Account) => void
}) {
  const hasLinkedItems = transactionCount > 0 || recurringPaymentCount > 0

  return (
    <article className="bg-white transition hover:-translate-y-0.5 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <div
            className={`rounded-3xl border p-4 text-3xl ${account.colorClass}`}
          >
            {account.emoji}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="line-clamp-2 break-words text-xl text-slate-950">
                {account.name}
              </h2>

              {hasLinkedItems && (
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-700">
                  Utilisé
                </span>
              )}
            </div>

            <p className="mt-1 text-sm text-slate-500">
              {getAccountTypeLabel(account.type)}
              {account.holder.trim() && (
                <>
                  {' · '}
                  <span className="font-bold text-slate-600">
                    {account.holder.trim()}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div
          className={`rounded-2xl border p-3 ${getAccountTypeStyle(
            account.type,
          )}`}
        >
          {getAccountTypeIcon(account.type)}
        </div>
      </div>

      <div className="mt-6 rounded-3xl bg-stone-50 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
          Solde actuel
        </p>

        <p className="tabular mt-2 break-words text-3xl font-black text-slate-950">
          {formatCurrency(account.balance)}
        </p>

        <button
          type="button"
          aria-label={`Comparer ${account.name} avec la banque`}
          onClick={() => onCheckRequest(account)}
          className="pop-btn pop-btn-secondary pop-btn-sm mt-3"
        >
          <Scale className="h-4 w-4" />
          Comparer avec la banque
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Mouvements
          </p>

          <p className="mt-1 text-xl font-black text-slate-950">
            {transactionCount}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Charges fixes
          </p>

          <p className="mt-1 text-xl font-black text-slate-950">
            {recurringPaymentCount}
          </p>
        </div>

        <div className="rounded-2xl bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Dernier mouvement
          </p>

          <p className="mt-1 truncate text-sm font-black text-slate-950">
            {lastTransactionTitle ?? 'Aucun'}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={`Modifier ${account.name}`}
          onClick={() => onEditRequest(account)}
          className="pop-btn pop-btn-secondary pop-btn-sm"
        >
          <Pencil className="h-4 w-4" />
          Modifier
        </button>

        {/* Un compte utilisé ne se supprime pas (ses mouvements partiraient avec) : il se clôture. */}
        {hasLinkedItems && onCloseRequest ? (
          <button
            type="button"
            aria-label={`Clôturer ${account.name}`}
            onClick={() => onCloseRequest(account)}
            className="pop-btn pop-btn-secondary pop-btn-sm"
          >
            <Archive className="h-4 w-4" />
            Clôturer
          </button>
        ) : (
          <button
            type="button"
            aria-label={`Supprimer ${account.name}`}
            onClick={() => onDeleteRequest(account)}
            className="pop-btn pop-btn-danger pop-btn-sm"
          >
            <Trash2 className="h-4 w-4" />
            Supprimer
          </button>
        )}
      </div>
    </article>
  )
}
