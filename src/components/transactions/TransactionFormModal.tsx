import { type FormEvent } from 'react'
import { X } from 'lucide-react'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import { budgetCategories } from '../../data/budgetCategories'
import type {
  Account,
  BudgetCategoryId,
  TransactionType,
} from '../../types/budget'
import {
  type TransactionFormValues,
  getFirstDestinationAccountId,
} from './transactionsHelpers'

export function TransactionFormModal({
  formValues,
  formError,
  accounts,
  isEditing,
  showDraftNotice,
  onDiscardDraft,
  onClose,
  onSubmit,
  onChange,
  suggestCategoryFor,
}: {
  formValues: TransactionFormValues
  formError: string
  accounts: Account[]
  isEditing: boolean
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onChange: (values: TransactionFormValues) => void
  suggestCategoryFor: (title: string) => BudgetCategoryId | null
}) {
  const suggestedCategory =
    formValues.type !== 'transfer' && formValues.title.trim().length >= 3
      ? suggestCategoryFor(formValues.title)
      : null
  const suggestion =
    suggestedCategory && suggestedCategory !== formValues.category
      ? budgetCategories.find((category) => category.id === suggestedCategory)
      : null
  const canTransfer = accounts.length >= 2
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)

  function updateField<Field extends keyof TransactionFormValues>(
    field: Field,
    value: TransactionFormValues[Field],
  ) {
    onChange({
      ...formValues,
      [field]: value,
    })
  }

  function updateAccountId(accountId: string) {
    onChange({
      ...formValues,
      accountId,
      toAccountId:
        formValues.type === 'transfer' &&
        (!formValues.toAccountId || formValues.toAccountId === accountId)
          ? getFirstDestinationAccountId(accounts, accountId)
          : formValues.toAccountId,
    })
  }

  function updateType(type: TransactionType) {
    const accountId = formValues.accountId || accounts[0]?.id || ''

    onChange({
      ...formValues,
      type,
      category:
        type === 'income'
          ? 'salary'
          : type === 'transfer'
            ? 'transfer'
            : 'groceries',
      accountId,
      toAccountId:
        type === 'transfer'
          ? getFirstDestinationAccountId(accounts, accountId)
          : '',
      isRecurring: type === 'transfer' ? false : formValues.isRecurring,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-3 md:items-center">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-modal-title"
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-stone-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                {isEditing ? 'Modification' : 'Nouvelle transaction'}
              </p>

              <h2
                id="transaction-modal-title"
                className="mt-1 font-display text-2xl font-semibold text-slate-950"
              >
                {isEditing ? 'Modifier le mouvement' : 'Ajouter un mouvement'}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {isEditing
                  ? 'Modifiez les informations. Les soldes seront corrigés automatiquement.'
                  : 'Ajoutez une dépense, un revenu ou un virement entre deux comptes.'}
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
        </div>

        <form onSubmit={onSubmit} className="space-y-5 p-5">
          {showDraftNotice && !isEditing && (
            <div className="flex flex-col gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="font-semibold text-emerald-900">
                ✍️ Nous avons récupéré votre saisie en cours.
              </p>

              <button
                type="button"
                onClick={onDiscardDraft}
                className="shrink-0 self-start rounded-full bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100 sm:self-auto"
              >
                Repartir de zéro
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5 rounded-[1.75rem] bg-stone-50 p-1.5 sm:gap-3 sm:p-2">
            <button
              type="button"
              onClick={() => updateType('expense')}
              className={`rounded-2xl px-2 py-3 text-sm font-black transition sm:px-4 ${
                formValues.type === 'expense'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-500 hover:bg-white'
              }`}
            >
              Dépense
            </button>

            <button
              type="button"
              onClick={() => updateType('income')}
              className={`rounded-2xl px-2 py-3 text-sm font-black transition sm:px-4 ${
                formValues.type === 'income'
                  ? 'bg-emerald-600 text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:bg-white'
              }`}
            >
              Revenu
            </button>

            <button
              type="button"
              disabled={!canTransfer}
              onClick={() => updateType('transfer')}
              className={`rounded-2xl px-2 py-3 text-sm font-black transition sm:px-4 ${
                formValues.type === 'transfer'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : canTransfer
                    ? 'text-slate-500 hover:bg-white'
                    : 'cursor-not-allowed text-slate-300'
              }`}
            >
              Virement
            </button>
          </div>

          {formValues.type === 'transfer' && !canTransfer && (
            <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
              Il faut au moins deux comptes pour faire un virement.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">Titre</span>

              <input
                value={formValues.title}
                onChange={(event) => updateField('title', event.target.value)}
                placeholder={
                  formValues.type === 'transfer'
                    ? 'Ex : Virement vers Livret A'
                    : 'Ex : Courses, salaire, Netflix...'
                }
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />

              {suggestion && (
                <button
                  type="button"
                  onClick={() => updateField('category', suggestion.id)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                >
                  Suggestion : {suggestion.emoji} {suggestion.name}
                  <span className="text-emerald-700">· appliquer</span>
                </button>
              )}
            </label>

            <label>
              <span className="text-sm font-bold text-slate-700">Montant</span>

              <input
                value={formValues.amount}
                onChange={(event) => updateField('amount', event.target.value)}
                placeholder="Ex : 42,50"
                inputMode="decimal"
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
              />
            </label>

            {formValues.type === 'transfer' ? (
              <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3">
                <p className="text-sm font-bold text-blue-800">
                  Catégorie automatique
                </p>

                <p className="mt-1 text-sm text-blue-700">
                  Ce mouvement sera enregistré comme un virement interne. Il ne
                  comptera ni comme une dépense, ni comme un revenu.
                </p>
              </div>
            ) : (
              <label>
                <span className="text-sm font-bold text-slate-700">
                  Catégorie
                </span>

                <select
                  value={formValues.category}
                  onChange={(event) =>
                    updateField(
                      'category',
                      event.target.value as BudgetCategoryId,
                    )
                  }
                  className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:bg-white focus:shadow-md"
                >
                  {budgetCategories
                    .filter((category) => category.id !== 'transfer')
                    .map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.emoji} {category.name}
                      </option>
                    ))}
                </select>
              </label>
            )}

            <label>
              <span className="text-sm font-bold text-slate-700">
                {formValues.type === 'transfer' ? 'Compte source' : 'Compte'}
              </span>

              <select
                value={formValues.accountId}
                onChange={(event) => updateAccountId(event.target.value)}
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:bg-white focus:shadow-md"
              >
                <option value="">Choisir un compte</option>

                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.emoji} {account.name}
                  </option>
                ))}
              </select>
            </label>

            {formValues.type === 'transfer' && (
              <label>
                <span className="text-sm font-bold text-slate-700">
                  Compte destination
                </span>

                <select
                  value={formValues.toAccountId}
                  onChange={(event) =>
                    updateField('toAccountId', event.target.value)
                  }
                  className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:bg-white focus:shadow-md"
                >
                  <option value="">Choisir un compte</option>

                  {accounts
                    .filter((account) => account.id !== formValues.accountId)
                    .map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.emoji} {account.name}
                      </option>
                    ))}
                </select>
              </label>
            )}

            <label>
              <span className="text-sm font-bold text-slate-700">Date</span>

              <input
                type="date"
                value={formValues.date}
                onChange={(event) => updateField('date', event.target.value)}
                className="mt-2 h-12 w-full rounded-2xl border-2 border-slate-900 bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:bg-white focus:shadow-md"
              />
            </label>

            {formValues.type !== 'transfer' && (
              <label className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3">
                <input
                  type="checkbox"
                  checked={formValues.isRecurring}
                  onChange={(event) =>
                    updateField('isRecurring', event.target.checked)
                  }
                  className="h-5 w-5 rounded border-stone-300 accent-emerald-700"
                />

                <span>
                  <span className="block text-sm font-bold text-slate-700">
                    Transaction récurrente
                  </span>

                  <span className="text-xs text-slate-500">
                    Exemple : loyer, abonnement, salaire.
                  </span>
                </span>
              </label>
            )}
          </div>

          <label className="block">
            <span className="text-sm font-bold text-slate-700">
              Note facultative
            </span>

            <textarea
              value={formValues.note}
              onChange={(event) => updateField('note', event.target.value)}
              placeholder="Ex : mise de côté mensuelle, achat exceptionnel..."
              rows={3}
              className="mt-2 w-full resize-none rounded-2xl border-2 border-slate-900 bg-white px-4 py-3 text-sm font-medium outline-none transition placeholder:text-slate-400 focus:bg-white focus:shadow-md"
            />
          </label>

          {formError && (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 md:flex-row md:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-stone-100 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-stone-200"
            >
              Annuler
            </button>

            <button
              type="submit"
              className="rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400"
            >
              {isEditing
                ? 'Enregistrer les modifications'
                : 'Ajouter le mouvement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
