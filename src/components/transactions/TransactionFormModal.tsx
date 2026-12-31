import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import type { FrequentTransaction } from '../../lib/spendingHabits'
import { AccountPills, CategoryPills } from '../ui/ChoicePills'
import { chooseAccounts, followUse } from '../../lib/accountChoice'
import { categoriesFor, fittingCategory } from '../../lib/movementCategories'
import { isRefund, isSetAsideCategory, isSpendingCategory } from '../../lib/spending'
import { SplitFields } from './SplitFields'
import { FrequentTransactions } from './FrequentTransactions'
import { budgetCategories } from '../../data/budgetCategories'
import type {
  Account,
  BudgetCategoryId,
  Transaction,
  TransactionType,
} from '../../types/budget'
import {
  getTransactionCategory,
  type TransactionFormValues,
} from './transactionsHelpers'

export function TransactionFormModal({
  isSaving,
  formValues,
  formError,
  accounts,
  transactions,
  isEditing,
  canSplit,
  showDraftNotice,
  onDiscardDraft,
  onClose,
  onSubmit,
  onChange,
  suggestCategoryFor,
  frequentTransactions,
}: {
  isSaving: boolean
  formValues: TransactionFormValues
  formError: string
  accounts: Account[]
  /** Historique, pour proposer le dernier compte utilisé. */
  transactions: Transaction[]
  isEditing: boolean
  /** Faux pour un mouvement lié à une dette ou une épargne. */
  canSplit: boolean
  showDraftNotice: boolean
  onDiscardDraft: () => void
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onChange: (values: TransactionFormValues) => void
  suggestCategoryFor: (title: string, type: TransactionType) => BudgetCategoryId | null
  /** Mouvements qui reviennent souvent, proposés en tête d'un ajout. */
  frequentTransactions: FrequentTransaction[]
}) {
  // Ce qui est déjà enregistré reste au choix, même mal rangé.
  const [saved] = useState(() => (isEditing ? formValues : null))
  const keep = saved?.type === formValues.type ? saved.category : undefined
  // Un revenu fixe rangé en Logement (loyer perçu) n'est pas un remboursement.
  const isMoneyBack =
    formValues.type === 'income' && !formValues.isRecurring && isSpendingCategory(formValues.category)
  const suggestedCategory =
    formValues.type !== 'transfer' && formValues.title.trim().length >= 3
      ? suggestCategoryFor(formValues.title, formValues.type)
      : null
  const suggestion =
    suggestedCategory &&
    suggestedCategory !== formValues.category &&
    formValues.type !== 'transfer' &&
    fittingCategory(formValues.type, suggestedCategory) === suggestedCategory
      ? budgetCategories.find((category) => category.id === suggestedCategory)
      : null
  const canTransfer = accounts.length >= 2
  // Un livret ou un placement déjà noté ici : un virement y ferait monter le solde.
  const canTransferTo = accounts.find(
    ({ id, type }) =>
      id !== formValues.accountId &&
      type === (formValues.category === 'investment' ? 'investment' : 'savings'),
  )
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
          ? chooseAccounts('transfer', accounts, { transactions }, accountId).toAccountId
          : formValues.toAccountId,
    })
  }

  function updateType(type: TransactionType) {
    onChange({
      ...formValues,
      // Un mouvement déjà enregistré garde son compte.
      ...(isEditing
        ? chooseAccounts(type, accounts, { transactions }, formValues.accountId)
        : followUse(formValues.accountId, formValues.type, type, accounts, { transactions })),
      type,
      category:
        type === 'income'
          ? 'salary'
          : type === 'transfer'
            ? 'transfer'
            : 'groceries',
      isRecurring: type === 'transfer' ? false : formValues.isRecurring,
      parts: [],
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
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-lg"
      >
        <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="pop-eyebrow">
                {isEditing ? 'Modification' : 'Nouvelle transaction'}
              </p>

              <h2
                id="transaction-modal-title"
                className="mt-1 text-slate-950 text-2xl"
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

          <div className="grid grid-cols-3 gap-1.5 rounded-3xl bg-stone-50 p-1.5 sm:gap-3 sm:p-2">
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
              aria-describedby={canTransfer ? undefined : 'transfer-hint'}
              onClick={() => updateType('transfer')}
              className={`rounded-2xl px-2 py-3 text-sm font-black transition sm:px-4 ${
                formValues.type === 'transfer'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : canTransfer
                    ? 'text-slate-500 hover:bg-white'
                    : 'cursor-not-allowed text-slate-400'
              }`}
            >
              Virement
            </button>

            {!canTransfer && (
              <p
                id="transfer-hint"
                className="col-span-3 px-2 pb-1 text-center text-sm font-semibold text-slate-600"
              >
                Ajoutez un deuxième compte pour faire un virement
              </p>
            )}
          </div>

          {!isEditing && (
            <FrequentTransactions
              items={frequentTransactions.filter(
                (item) => item.type === formValues.type,
              )}
              selectedTitle={formValues.title}
              onPick={(item) =>
                onChange({
                  ...formValues,
                  title: item.title,
                  amount: item.amount.toFixed(2).replace('.', ','),
                  category:
                    formValues.type === 'transfer'
                      ? item.category
                      : fittingCategory(formValues.type, item.category),
                  accountId: item.accountId,
                })
              }
            />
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
                className="pop-field mt-2"
              />

              {suggestion && (
                <button
                  type="button"
                  onClick={() => updateField('category', suggestion.id)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                >
                  Suggestion&nbsp;: {suggestion.emoji} {suggestion.name}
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
                className="pop-field mt-2"
              />
            </label>

          </div>

          {formValues.type === 'transfer' ? (
            <p className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
              Virement interne&nbsp;: il ne compte ni comme une dépense, ni comme un
              revenu.
            </p>
          ) : (
            <CategoryPills
              categories={categoriesFor(formValues.type, {
                isRefund: isMoneyBack,
                keep: formValues.type === 'income' ? formValues.category : keep,
              })}
              value={formValues.category}
              onChange={(category) =>
                onChange({
                  ...formValues,
                  category,
                  parts: formValues.parts?.filter((part) => part.category !== category),
                })
              }
            />
          )}

          {formValues.type === 'income' && !formValues.isRecurring && (
            <label className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3">
              <input
                type="checkbox"
                checked={isMoneyBack}
                onChange={(event) =>
                  updateField(
                    'category',
                    !event.target.checked
                      ? 'salary'
                      : suggestedCategory && isSpendingCategory(suggestedCategory)
                        ? suggestedCategory
                        : 'shopping',
                  )
                }
                className="h-5 w-5 shrink-0 rounded border-stone-300 accent-emerald-700"
              />

              <span>
                <span className="block text-sm font-bold text-slate-700">C’est un remboursement</span>
                <span className="text-xs text-slate-500">
                  Exemple&nbsp;: un achat rendu, un soin remboursé.
                </span>
              </span>
            </label>
          )}

          {isRefund(formValues) && (
            <p className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Compté comme un remboursement&nbsp;: vos dépenses «&nbsp;
              {getTransactionCategory(formValues.category).name}&nbsp;» baissent, vos revenus ne
              changent pas.
            </p>
          )}

          {formValues.type === 'expense' && isSetAsideCategory(formValues.category) && (
            <p className="rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm text-slate-800">
              Compté dans «&nbsp;Mis de côté&nbsp;», pas dans vos dépenses.
              {canSplit && canTransferTo && (
                <>
                  {' '}
                  Si cet argent part vers «&nbsp;{canTransferTo.name}&nbsp;», choisissez plutôt
                  «&nbsp;Virement&nbsp;»&nbsp;: le solde de ce compte montera aussi.
                </>
              )}
            </p>
          )}

          {formValues.type === 'expense' && canSplit && (
            <SplitFields
              amount={formValues.amount}
              category={formValues.category}
              parts={formValues.parts ?? []}
              onChange={(parts) => updateField('parts', parts)}
            />
          )}

          <AccountPills
            label={formValues.type === 'transfer' ? 'Compte source' : 'Compte'}
            accounts={accounts}
            value={formValues.accountId}
            onChange={updateAccountId}
          />

          {formValues.type === 'transfer' && (
            <AccountPills
              label="Compte destination"
              accounts={accounts.filter(
                (account) => account.id !== formValues.accountId,
              )}
              value={formValues.toAccountId}
              onChange={(accountId) => updateField('toAccountId', accountId)}
            />
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label>
              <span className="text-sm font-bold text-slate-700">Date</span>

              <input
                type="date"
                value={formValues.date}
                onChange={(event) => updateField('date', event.target.value)}
                className="pop-field mt-2"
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
                    Exemple&nbsp;: loyer, abonnement, salaire.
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
              className="pop-field mt-2 resize-none"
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
              className="pop-btn pop-btn-secondary"
            >
              Annuler
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="pop-btn pop-btn-primary"
            >
              {isSaving ? 'Enregistrement…' : isEditing
                ? 'Enregistrer les modifications'
                : 'Ajouter le mouvement'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
