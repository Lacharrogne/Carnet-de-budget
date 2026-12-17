import { useState, type FormEvent, type ReactNode } from 'react'
import {
  Building2,
  CircleDollarSign,
  Coins,
  CreditCard,
  Plus,
  ReceiptText,
  Trash2,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import { useFormDraft } from '../lib/useFormDraft'
import { useBudgetData } from '../context/useBudgetData'
import { useHolderFilter } from '../context/useHolderFilter'
import {
  filterAccountsByHolder,
  filterTransactionsByHolder,
} from '../lib/holderFilter'
import type { Account } from '../types/budget'
import { formatCurrency } from '../utils/formatCurrency'
import {
  type AccountFormValues,
  ACCOUNT_DRAFT_KEY,
  accountDraftHasContent,
  defaultAccountFormValues,
  createAccountId,
  getAccountFormValues,
  parseAmount,
  getAccountColorClass,
  isTransactionLinkedToAccount,
} from '../components/accounts/accountsHelpers'
import { AccountFormModal } from '../components/accounts/AccountFormModal'
import { AccountCard } from '../components/accounts/AccountCard'
import { RecentAccountTransaction } from '../components/accounts/RecentAccountTransaction'

function PageStatCard({
  title,
  value,
  description,
  icon,
  variant,
}: {
  title: string
  value: string
  description: string
  icon: ReactNode
  variant: 'emerald' | 'blue' | 'amber' | 'violet'
}) {
  const variants = {
    emerald: 'border-slate-900 bg-emerald-100 text-emerald-900 shadow-md',
    blue: 'border-slate-900 bg-blue-100 text-blue-900 shadow-md',
    amber: 'border-slate-900 bg-amber-100 text-amber-900 shadow-md',
    violet: 'border-slate-900 bg-violet-100 text-violet-900 shadow-md',
  }

  const iconVariants = {
    emerald: 'bg-emerald-100 text-emerald-700',
    blue: 'bg-blue-100 text-blue-700',
    amber: 'bg-amber-100 text-amber-700',
    violet: 'bg-violet-100 text-violet-700',
  }

  return (
    <article className={`rounded-[1.75rem] border p-5 ${variants[variant]}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="tabular mt-3 text-3xl font-black tracking-tight">
            {value}
          </p>
          <p className="mt-2 text-sm opacity-90">{description}</p>
        </div>

        <div className={`rounded-2xl p-3 ${iconVariants[variant]}`}>
          {icon}
        </div>
      </div>
    </article>
  )
}

function EmptyAccountsCard({ onCreateAccount }: { onCreateAccount: () => void }) {
  return (
    <div className="rounded-[1.75rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
      <p className="text-4xl">🏦</p>

      <h3 className="mt-4 text-xl font-black text-slate-950">
        Aucun compte pour le moment
      </h3>

      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
        Créez votre premier compte pour pouvoir enregistrer vos revenus,
        dépenses et virements. Chaque transaction viendra ensuite modifier les
        soldes automatiquement.
      </p>

      <button
        type="button"
        onClick={onCreateAccount}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-emerald-400"
      >
        <Plus className="h-4 w-4" />
        Créer mon premier compte
      </button>
    </div>
  )
}

export default function AccountsPage() {
  const {
    accounts: allAccounts,
    transactions: allTransactions,
    recurringPayments,
    addAccount,
    updateAccount,
    updateAccountBalance,
    deleteAccount,
  } = useBudgetData()

  const { selectedHolder } = useHolderFilter()

  // Filtre global « par personne » : on n'affiche que les comptes du titulaire
  // sélectionné (et les transactions rattachées à ses comptes).
  const accounts = filterAccountsByHolder(allAccounts, selectedHolder)
  const transactions = filterTransactionsByHolder(
    allTransactions,
    allAccounts,
    selectedHolder,
  )

  const [isAccountFormOpen, setIsAccountFormOpen] = useState(false)
  const [accountFormValues, setAccountFormValues] =
    useState<AccountFormValues>(defaultAccountFormValues)
  const [accountFormError, setAccountFormError] = useState('')
  const [accountToEdit, setAccountToEdit] = useState<Account | null>(null)
  const [accountToDelete, setAccountToDelete] = useState<Account | null>(null)
  const [showDraftNotice, setShowDraftNotice] = useState(false)

  const { clearDraft } = useFormDraft({
    key: ACCOUNT_DRAFT_KEY,
    values: accountFormValues,
    isOpen: isAccountFormOpen,
    isEditing: Boolean(accountToEdit),
    hasContent: accountDraftHasContent,
    onRestore: (draft) => {
      setAccountFormValues(draft)
      setAccountToEdit(null)
      setShowDraftNotice(true)
      setIsAccountFormOpen(true)
    },
  })

  const discardDraft = () => {
    clearDraft()
    setShowDraftNotice(false)
    setAccountFormValues(defaultAccountFormValues)
    setAccountFormError('')
  }

  const totalBalance = accounts.reduce((total, account) => {
    return total + account.balance
  }, 0)

  const currentAccountsTotal = accounts
    .filter((account) => account.type === 'current')
    .reduce((total, account) => total + account.balance, 0)

  const savingsTotal = accounts
    .filter((account) => account.type === 'savings')
    .reduce((total, account) => total + account.balance, 0)

  const investmentTotal = accounts
    .filter((account) => account.type === 'investment')
    .reduce((total, account) => total + account.balance, 0)

  // Suggestions de titulaires (pour la saisie) à partir de l'existant.
  const holderSuggestions = Array.from(
    new Set(
      allAccounts.map((account) => account.holder.trim()).filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b))

  // Regroupement des comptes par titulaire (ordre d'apparition conservé).
  const accountGroups: { holder: string; accounts: Account[] }[] = []
  for (const account of accounts) {
    const holder = account.holder.trim() || 'Commun'
    const existing = accountGroups.find((group) => group.holder === holder)

    if (existing) {
      existing.accounts.push(account)
    } else {
      accountGroups.push({ holder, accounts: [account] })
    }
  }

  // On n'affiche les en-têtes par titulaire que si la fonction est réellement
  // utilisée (au moins deux groupes distincts).
  const isGroupedByHolder = accountGroups.length > 1

  const recentTransactions = [...transactions]
    .sort((firstTransaction, secondTransaction) =>
      secondTransaction.date.localeCompare(firstTransaction.date),
    )
    .slice(0, 5)

  const accountToDeleteTransactionCount = accountToDelete
    ? transactions.filter((transaction) =>
        isTransactionLinkedToAccount(transaction, accountToDelete.id),
      ).length
    : 0

  const accountToDeleteRecurringPaymentCount = accountToDelete
    ? recurringPayments.filter(
        (payment) => payment.accountId === accountToDelete.id,
      ).length
    : 0

  const accountToDeleteHasLinkedItems =
    accountToDeleteTransactionCount > 0 ||
    accountToDeleteRecurringPaymentCount > 0

  function getAccountName(accountId?: string) {
    if (!accountId) {
      return 'Compte inconnu'
    }

    return (
      allAccounts.find((account) => account.id === accountId)?.name ??
      'Compte inconnu'
    )
  }

  function openAccountForm() {
    setAccountToEdit(null)
    setAccountFormValues(defaultAccountFormValues)
    setAccountFormError('')
    setIsAccountFormOpen(true)
  }

  function openEditAccountForm(account: Account) {
    setAccountToEdit(account)
    setAccountFormValues(getAccountFormValues(account))
    setAccountFormError('')
    setIsAccountFormOpen(true)
  }

  function closeAccountForm() {
    clearDraft()
    setShowDraftNotice(false)
    setIsAccountFormOpen(false)
    setAccountToEdit(null)
    setAccountFormValues(defaultAccountFormValues)
    setAccountFormError('')
  }

  function handleAccountSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const name = accountFormValues.name.trim()
    const emoji = accountFormValues.emoji.trim() || '🏦'
    const balance = parseAmount(accountFormValues.balance)

    if (!name) {
      setAccountFormError('Ajoutez un nom pour le compte.')
      return
    }

    if (!Number.isFinite(balance)) {
      setAccountFormError('Ajoutez un solde valide.')
      return
    }

    const nextAccount: Account = {
      id: accountToEdit?.id ?? createAccountId(),
      name,
      type: accountFormValues.type,
      balance,
      emoji,
      colorClass: getAccountColorClass(accountFormValues.type),
      holder: accountFormValues.holder.trim(),
    }

    if (accountToEdit) {
      updateAccount(nextAccount)
    } else {
      addAccount(nextAccount)
    }

    closeAccountForm()
  }

  function confirmDeleteAccount() {
    if (!accountToDelete) {
      return
    }

    if (accountToDeleteHasLinkedItems) {
      setAccountToDelete(null)
      return
    }

    deleteAccount(accountToDelete.id)
    setAccountToDelete(null)
  }

  function renderAccountCard(account: Account) {
    const accountTransactions = transactions.filter((transaction) =>
      isTransactionLinkedToAccount(transaction, account.id),
    )

    const accountRecurringPayments = recurringPayments.filter(
      (payment) => payment.accountId === account.id,
    )

    const lastTransaction = [...accountTransactions].sort(
      (firstTransaction, secondTransaction) =>
        secondTransaction.date.localeCompare(firstTransaction.date),
    )[0]

    return (
      <AccountCard
        key={`${account.id}-${account.name}-${account.type}-${account.balance}-${account.emoji}-${account.holder}`}
        account={account}
        transactionCount={accountTransactions.length}
        recurringPaymentCount={accountRecurringPayments.length}
        lastTransactionTitle={lastTransaction?.title}
        onBalanceChange={updateAccountBalance}
        onEditRequest={openEditAccountForm}
        onDeleteRequest={setAccountToDelete}
      />
    )
  }

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden rounded-[1.75rem] border border-blue-200 bg-blue-100 shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="absolute -right-6 -top-8 h-52 w-52 rounded-full bg-blue-300/45 blur-3xl" />
          <div className="absolute bottom-0 right-24 h-36 w-36 rounded-full bg-emerald-300/40 blur-3xl" />

          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                Comptes bancaires
              </p>

              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-950 md:text-[2.4rem] md:leading-[1.1]">
                Vue complète de vos comptes
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                Suivez votre compte courant, votre épargne, vos espèces et vos
                comptes d’investissement. Les revenus, dépenses et virements
                modifient automatiquement les soldes des comptes concernés.
              </p>
            </div>

            <button
              type="button"
              onClick={openAccountForm}
              className="flex w-fit items-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-900 shadow-md transition hover:-translate-y-0.5 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              Nouveau compte
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <PageStatCard
          title="Solde total"
          value={formatCurrency(totalBalance)}
          description="Tous les comptes réunis"
          icon={<WalletCards className="h-5 w-5" />}
          variant="emerald"
        />

        <PageStatCard
          title="Comptes courants"
          value={formatCurrency(currentAccountsTotal)}
          description="Argent disponible au quotidien"
          icon={<CreditCard className="h-5 w-5" />}
          variant="blue"
        />

        <PageStatCard
          title="Épargne"
          value={formatCurrency(savingsTotal)}
          description="Argent mis de côté"
          icon={<Coins className="h-5 w-5" />}
          variant="amber"
        />

        <PageStatCard
          title="Investissements"
          value={formatCurrency(investmentTotal)}
          description="Comptes long terme"
          icon={<TrendingUp className="h-5 w-5" />}
          variant="violet"
        />
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Liste des comptes
              </p>

              <h2 className="mt-1 text-2xl font-black text-slate-950">
                {accounts.length} compte{accounts.length > 1 ? 's' : ''}
              </h2>
            </div>

            <div className="rounded-2xl bg-blue-50 p-3 text-blue-700">
              <Building2 className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4">
            {accounts.length === 0 ? (
              <EmptyAccountsCard onCreateAccount={openAccountForm} />
            ) : isGroupedByHolder ? (
              accountGroups.map((group) => {
                const subtotal = group.accounts.reduce(
                  (total, account) => total + account.balance,
                  0,
                )

                return (
                  <div key={group.holder} className="space-y-3">
                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-stone-50 px-4 py-2.5">
                      <p className="text-sm font-black text-slate-700">
                        {group.holder} · {group.accounts.length} compte
                        {group.accounts.length > 1 ? 's' : ''}
                      </p>
                      <p className="tabular text-sm font-black text-slate-900">
                        {formatCurrency(subtotal)}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                      {group.accounts.map(renderAccountCard)}
                    </div>
                  </div>
                )
              })
            ) : (
              accounts.map(renderAccountCard)
            )}
          </div>
        </div>

        <div className="space-y-6">
          <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-emerald-700">
                  Lecture rapide
                </p>

                <h2 className="mt-1 text-2xl font-black text-slate-950">
                  Répartition
                </h2>
              </div>

              <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-700">
                <CircleDollarSign className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {accounts.length > 0 ? (
                accounts.map((account) => {
                  const percentage =
                    totalBalance > 0
                      ? Math.round((account.balance / totalBalance) * 100)
                      : 0

                  return (
                    <div key={`ratio-${account.id}`}>
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-sm font-black text-slate-800">
                          {account.emoji} {account.name}
                        </p>

                        <p className="text-sm font-black text-slate-500">
                          {percentage}&nbsp;%
                        </p>
                      </div>

                      <div className="h-3 overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{
                            width: `${account.balance > 0 ? Math.max(percentage, 3) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="rounded-[1.5rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                  <p className="text-3xl">📊</p>

                  <h3 className="mt-4 text-xl font-black text-slate-950">
                    Répartition vide
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    Ajoutez un compte pour voir la répartition de votre argent.
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-emerald-700">
                  Activité récente
                </p>

                <h2 className="mt-1 text-2xl font-black text-slate-950">
                  Derniers mouvements
                </h2>
              </div>

              <div className="rounded-2xl bg-stone-100 p-3 text-slate-700">
                <ReceiptText className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {recentTransactions.length > 0 ? (
                recentTransactions.map((transaction) => (
                  <RecentAccountTransaction
                    key={transaction.id}
                    transaction={transaction}
                    sourceAccountName={getAccountName(transaction.accountId)}
                    destinationAccountName={getAccountName(
                      transaction.toAccountId,
                    )}
                  />
                ))
              ) : (
                <div className="rounded-[1.5rem] border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                  <p className="text-3xl">🧾</p>

                  <h3 className="mt-4 text-xl font-black text-slate-950">
                    Aucun mouvement
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    Les transactions et virements liés aux comptes apparaîtront
                    ici.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </section>

      {isAccountFormOpen && (
        <AccountFormModal
          formValues={accountFormValues}
          formError={accountFormError}
          isEditing={Boolean(accountToEdit)}
          holderSuggestions={holderSuggestions}
          showDraftNotice={showDraftNotice}
          onDiscardDraft={discardDraft}
          onClose={closeAccountForm}
          onChange={setAccountFormValues}
          onSubmit={handleAccountSubmit}
        />
      )}

      {accountToDelete && (
        <ConfirmActionModal
          eyebrow={
            accountToDeleteHasLinkedItems ? 'Compte utilisé' : 'Suppression'
          }
          title={
            accountToDeleteHasLinkedItems
              ? 'Impossible de supprimer ce compte'
              : 'Supprimer ce compte ?'
          }
          description={
            accountToDeleteHasLinkedItems
              ? `"${accountToDelete.name}" est lié à ${accountToDeleteTransactionCount} mouvement${
                  accountToDeleteTransactionCount > 1 ? 's' : ''
                } et ${accountToDeleteRecurringPaymentCount} charge${
                  accountToDeleteRecurringPaymentCount > 1 ? 's' : ''
                } fixe${
                  accountToDeleteRecurringPaymentCount > 1 ? 's' : ''
                }. Pour éviter de casser vos données, supprimez ou réattribuez d’abord ces éléments.`
              : `Vous êtes sur le point de supprimer "${accountToDelete.name}". Cette action retirera ce compte de votre suivi.`
          }
          confirmLabel={
            accountToDeleteHasLinkedItems ? 'Compris' : 'Supprimer le compte'
          }
          cancelLabel="Annuler"
          icon={<Trash2 className="h-5 w-5" />}
          variant={accountToDeleteHasLinkedItems ? 'warning' : 'danger'}
          onCancel={() => setAccountToDelete(null)}
          onConfirm={confirmDeleteAccount}
        />
      )}
    </div>
  )
}
