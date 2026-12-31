import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { Link } from 'react-router'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { useSaving } from '../../hooks/useSaving'
import { chooseAccounts } from '../../lib/accountChoice'
import { isClosed, openAccounts } from '../../lib/closedAccounts'
import { categoriesFor } from '../../lib/movementCategories'
import { getMainAccountId, totalOf, type ReleaseChoice, type SavingSource } from '../../lib/savings'
import type { Account, BudgetCategoryId } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'
import { AccountPills, CategoryPills } from '../ui/ChoicePills'
import { getSaveMoneyTargetCurrentAmount, getSaveMoneyTargetTitle, type SaveMoneyTarget } from './goalsHelpers'

/** Un achat, pas une nouvelle épargne ni un remboursement de dette. */
const PURCHASES = categoriesFor('expense').filter(({ id }) => !['savings', 'debt', 'investment'].includes(id))

/** Que devient l'argent d'un objectif ou d'un fonds : en le supprimant, ou une fois atteint. */
export function ReleaseSavingsModal({
  target,
  isDeleting,
  sources,
  accounts: allAccounts,
  onClose,
  onConfirm,
}: {
  target: SaveMoneyTarget
  isDeleting: boolean
  sources: SavingSource[]
  accounts: Account[]
  onClose: () => void
  /** Rend `''` ou le problème rencontré. */
  onConfirm: (amount: number, choice: ReleaseChoice) => Promise<string>
}) {
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)
  const { isSaving, save } = useSaving()
  const accounts = openAccounts(allAccounts)
  const accountOf = (id: string) => allAccounts.find((account) => account.id === id)
  const canReturn = sources.every(({ accountId }) => {
    const account = accountOf(accountId)
    return account !== undefined && !isClosed(account)
  })
  const mainAccountId = getMainAccountId(sources, allAccounts)
  // « Un autre compte » : celui d'origine n'y figure pas, sauf s'il y en a plusieurs.
  const others = canReturn && sources.length === 1 ? accounts.filter(({ id }) => id !== sources[0].accountId) : accounts
  const [to, setTo] = useState<ReleaseChoice['to']>(canReturn ? 'origin' : 'account')
  const [accountId, setAccountId] = useState(() => chooseAccounts('other', others).accountId || mainAccountId)
  const [category, setCategory] = useState<BudgetCategoryId>('other')
  const [error, setError] = useState('')

  const title = getSaveMoneyTargetTitle(target)
  const amount = totalOf(sources)
  const typed = Math.max(0, getSaveMoneyTargetCurrentAmount(target) - amount)
  const kind = target.type === 'goal' ? 'objectif' : 'fonds'
  const those = target.type === 'goal' ? 'cet objectif' : 'ce fonds'
  const mainAccount = accountOf(mainAccountId)
  const origin = sources
    .map((source) => `${formatCurrency(source.amount)} sur ${accountOf(source.accountId)?.name ?? 'Compte inconnu'}`)
    .join(', ')

  const choices: { id: ReleaseChoice['to']; name: string; detail: string }[] = [
    ...(canReturn
      ? [{ id: 'origin' as const, name: sources.length > 1 ? 'Le remettre sur les comptes d’origine' : 'Le remettre sur le compte d’origine', detail: origin }]
      : []),
    ...(others.length > 0
      ? [{ id: 'account' as const, name: 'Le remettre sur un autre compte', detail: 'Vous choisissez lequel.' }]
      : []),
    {
      id: 'spent',
      name: 'Il a été dépensé',
      detail: `Un achat de ${formatCurrency(amount)} est noté${mainAccount ? ` sur ${mainAccount.name}, dont le solde ne bouge pas` : ''}.`,
    },
  ]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (amount > 0 && accounts.length === 0) return setError('Rouvrez ou créez d’abord un compte.')
    const choice: ReleaseChoice =
      amount === 0 || to === 'origin'
        ? { to: 'origin' }
        : to === 'account'
          ? { to, accountId }
          : { to, accountId: mainAccountId, category }
    if (await save(() => onConfirm(amount, choice), setError)) onClose()
  }

  const heading = isDeleting ? `Supprimer ${those}\u00a0?` : 'Utiliser cet argent'
  const purchaseLink = `/transactions?${new URLSearchParams({ action: 'new', titre: title, montant: String(typed) })}`

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-3 md:items-center">
      <button
        type="button"
        aria-label="Fermer la fenêtre"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="release-modal-title"
        tabIndex={-1}
        className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white shadow-lg"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-stone-100 bg-white p-5">
          <div className="min-w-0">
            <p className="pop-eyebrow break-words">{title}</p>
            <h2 id="release-modal-title" className="mt-1 text-2xl text-slate-950">
              {heading}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full bg-stone-100 p-3 text-slate-500 transition hover:bg-stone-200 hover:text-slate-950"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {amount > 0 ? (
            <>
              <div className="rounded-2xl bg-emerald-50 p-4">
                <p className="text-sm font-semibold text-emerald-700">Argent venu de vos comptes</p>
                <p className="tabular mt-1 text-3xl font-black text-slate-950">{formatCurrency(amount)}</p>
              </div>

              <fieldset>
                <legend className="text-sm font-bold text-slate-700">Que devient cet argent&nbsp;?</legend>
                <div className="mt-2 grid grid-cols-1 gap-2">
                  {choices.map((choice) => (
                    <label
                      key={choice.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 transition ${
                        to === choice.id ? 'bg-emerald-100 ring-2 ring-slate-900' : 'bg-white ring-1 ring-stone-300 hover:bg-stone-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="release-choice"
                        value={choice.id}
                        checked={to === choice.id}
                        onChange={() => setTo(choice.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-emerald-700"
                      />
                      <span className="min-w-0">
                        <span className="block font-bold text-slate-950">{choice.name}</span>
                        <span className="block text-sm text-slate-600">{choice.detail}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {to === 'account' && (
                <AccountPills label="Remettre sur" accounts={others} value={accountId} onChange={setAccountId} />
              )}
              {to === 'spent' && <CategoryPills categories={PURCHASES} value={category} onChange={setCategory} />}

              <p className="text-sm leading-6 text-slate-600">
                {to === 'spent'
                  ? `Votre patrimoine baisse de ${formatCurrency(amount)}, le prix de l’achat.`
                  : `Votre patrimoine ne change pas. ${
                      to === 'origin' && sources.length > 1
                        ? 'Un « Retour d’épargne » par compte est noté'
                        : 'Un « Retour d’épargne » est noté'
                    } dans vos transactions.`}
                {!isDeleting && ` L’${kind === 'objectif' ? 'objectif' : 'épargne du fonds'} repart de ${formatCurrency(typed)}.`}
              </p>
            </>
          ) : (
            <p className="text-sm leading-6 text-slate-600">
              Aucun argent n’a été versé depuis un de vos comptes : vos soldes et votre patrimoine ne changent pas.
            </p>
          )}

          {typed > 0 && (
            <p className="rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-slate-700">
              {formatCurrency(typed)} ont été notés à la main comme «&nbsp;déjà mis de côté&nbsp;». Cet argent est
              toujours sur vos comptes, il n’y a rien à remettre.
              {!isDeleting && ' Notez votre achat comme une dépense, puis corrigez le montant dans « Modifier ».'}
            </p>
          )}

          {error && (
            <div role="alert" className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 md:flex-row md:justify-end">
            <button type="button" onClick={onClose} className="pop-btn pop-btn-secondary">
              Annuler
            </button>

            {amount > 0 || isDeleting ? (
              <button
                type="submit"
                disabled={isSaving}
                className={`pop-btn ${isDeleting ? 'pop-btn-danger' : 'pop-btn-primary'}`}
              >
                {isSaving
                  ? 'Enregistrement…'
                  : isDeleting
                    ? `Supprimer ${target.type === 'goal' ? 'l’objectif' : 'le fonds'}`
                    : to === 'spent'
                      ? 'Noter l’achat'
                      : 'Remettre cet argent'}
              </button>
            ) : (
              <Link to={purchaseLink} className="pop-btn pop-btn-primary">
                Noter l’achat
              </Link>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
