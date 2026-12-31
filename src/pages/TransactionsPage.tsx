import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  clearFormDraft,
  loadFormDraft,
  saveFormDraft,
} from '../lib/formDraft'
import {
  parseTransactionPrefill,
  PREFILL_PARAM_KEYS,
} from '../lib/transactionPrefill'
import { Link, useLocation, useSearchParams } from 'react-router'
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  CalendarDays,
  Download,
  FileUp,
  Filter,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Trash2,
  WalletCards,
  XCircle,
} from 'lucide-react'
import Mipop from '../components/Mipop'
import ConfirmActionModal from '../components/ui/ConfirmActionModal'
import ImportTransactionsModal from '../components/transactions/ImportTransactionsModal'
import { useSaving } from '../hooks/useSaving'
import { sortAccounts } from '../lib/accountChoice'
import { openAccounts } from '../lib/closedAccounts'
import { useBudgetData } from '../context/useBudgetData'
import { useHolderFilter } from '../context/useHolderFilter'
import { filterTransactionsByHolder } from '../lib/holderFilter'
import { budgetCategories } from '../data/budgetCategories'
import {
  buildHistoryIndex,
  suggestCategory,
} from '../services/categorizationService'
import {
  buildTransactionRows,
  exportTransactionsToCsv,
  exportTransactionsToPdf,
} from '../services/exportService'
import type {
  Transaction,
  TransactionType,
} from '../types/budget'
import { formatCurrency } from '../utils/formatCurrency'
import { burstAtCenter } from '../lib/playful'
import {
  type TransactionFormValues,
  transferCategory,
  PAGE_SIZE,
  createTransactionId,
  getDefaultFormValues,
  TRANSACTION_DRAFT_KEY,
  transactionDraftHasContent,
  normalizeFormValues,
  getTransactionFormValues,
  getTransactionCategory,
  parseAmount,
} from '../components/transactions/transactionsHelpers'
import { TransactionCard } from '../components/transactions/TransactionCard'
import {
  NO_FILTERS,
  filterMovements,
  hasFilters,
  readMovementFilters,
  sumMovements,
  writeMovementFilters,
  type MovementFilters,
  type SortOption,
} from '../lib/movementFilter'
import { partTitle, restAfterParts, splitProblem, withoutSavedPart } from '../lib/splitMovement'
import { fittingCategory } from '../lib/movementCategories'
import { getFrequentTransactions } from '../lib/spendingHabits'
import { localDateKey } from '../lib/dateKey'
import { TransactionFormModal } from '../components/transactions/TransactionFormModal'
import StatCard from '../components/ui/StatCard'
import { SetAsideLine } from '../components/ui/SetAsideLine'
import { getCurrency } from '../lib/currencyPreference'

function NoAccountWarning() {
  return (
    <section className="bg-amber-50 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className="p-3 text-amber-700 rounded-2xl border border-stone-200 bg-white">
            <WalletCards className="h-6 w-6" />
          </div>

          <div>
            <p className="pop-eyebrow">
              Compte nécessaire
            </p>

            <h2 className="mt-1 text-xl text-amber-950">
              Créez d’abord un compte pour ajouter des transactions
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-800">
              Une transaction doit être liée à un compte pour que le solde soit
              automatiquement corrigé. Une fois votre premier compte créé, vous
              pourrez ajouter revenus, dépenses et virements.
            </p>
          </div>
        </div>

        <Link
          to="/comptes"
          className="pop-btn pop-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Créer un compte
        </Link>
      </div>
    </section>
  )
}

export default function TransactionsPage() {
  const { isSaving, save } = useSaving()
  const {
    accounts: allAccounts,
    transactions: allTransactions,
    addTransaction,
    waitingIds,
    refusedIds,
    updateTransaction,
    deleteTransaction,
  } = useBudgetData()

  const { selectedHolder } = useHolderFilter()
  const accounts = useMemo(() => openAccounts(allAccounts), [allAccounts])

  // Filtre « par personne » : on n'affiche que les transactions rattachées aux
  // comptes du titulaire sélectionné (les comptes restent disponibles pour les
  // formulaires et l'affichage des noms).
  const localTransactions = filterTransactionsByHolder(
    allTransactions,
    allAccounts,
    selectedHolder,
  )

  const [isFormOpen, setIsFormOpen] = useState(false)
  const { key: locationKey, state: locationState } = useLocation()
  // « Ajouter un revenu », depuis la prévision de l'accueil.
  const [formValues, setFormValues] = useState<TransactionFormValues>(() => ({
    ...getDefaultFormValues(),
    ...(locationState?.isIncome ? { type: 'income', category: 'salary' } : {}),
  }))
  const [formError, setFormError] = useState('')
  const [transactionToEdit, setTransactionToEdit] =
    useState<Transaction | null>(null)
  const [transactionToDelete, setTransactionToDelete] =
    useState<Transaction | null>(null)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [isExportBlocked, setIsExportBlocked] = useState(false)
  const [showDraftNotice, setShowDraftNotice] = useState(false)
  const hasRestoredDraft = useRef(false)
  const [searchParams, setSearchParams] = useSearchParams()

  // Les filtres vivent dans l'adresse : ils restent après un rechargement, et
  // la recherche générale ou un budget peuvent ouvrir la page déjà filtrée.
  const [filters, setFilters] = useState(() => readMovementFilters(searchParams))
  const [knownLocation, setKnownLocation] = useState(locationKey)
  if (knownLocation !== locationKey) {
    setKnownLocation(locationKey)
    if (!locationState?.isFiltering) setFilters(readMovementFilters(searchParams))
  }

  function changeFilters(changes: Partial<MovementFilters>) {
    const next = { ...filters, ...changes }
    setFilters(next)
    setSearchParams((current) => writeMovementFilters(current, next), {
      replace: true,
      state: { isFiltering: true },
    })
  }

  // Restauration du brouillon au chargement (cas typique : on a quitté l'app
  // en pleine saisie puis on y revient → la page a été rechargée). On rouvre
  // le formulaire d'ajout pré-rempli plutôt que de tout perdre.
  useEffect(() => {
    if (hasRestoredDraft.current) return
    if (accounts.length === 0) return
    hasRestoredDraft.current = true

    // Un lien explicite (ex. « Enregistrer mes courses » depuis le Carnet de
    // recettes) passe avant un vieux brouillon : c'est l'intention du moment.
    const prefill = parseTransactionPrefill(searchParams)
    if (prefill) {
      const defaults = getDefaultFormValues()
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Pré-remplissage (lien) ou restauration d'un brouillon : dépend des comptes chargés de façon asynchrone, donc impossible en état initial. Protégé par une ref pour ne s'exécuter qu'une fois.
      setFormValues({
        ...defaults,
        type: 'expense',
        title: prefill.title,
        amount: prefill.amount,
        category: prefill.category,
        note: prefill.note,
      })
      setTransactionToEdit(null)
      setShowDraftNotice(false)
      setIsFormOpen(true)

      const nextSearchParams = new URLSearchParams(searchParams)
      PREFILL_PARAM_KEYS.forEach((key) => nextSearchParams.delete(key))
      nextSearchParams.delete('action')
      setSearchParams(nextSearchParams, { replace: true })
      return
    }

    const draft = loadFormDraft<TransactionFormValues>(TRANSACTION_DRAFT_KEY)
    if (draft && transactionDraftHasContent(draft)) {
      const values = normalizeFormValues(draft, accounts, allTransactions)
      setFormValues(
        values.type === 'transfer'
          ? values
          : { ...values, category: fittingCategory(values.type, values.category) },
      )
      setTransactionToEdit(null)
      setShowDraftNotice(true)
      setIsFormOpen(true)
    }
  }, [accounts, allTransactions, searchParams, setSearchParams])

  // Sauvegarde continue du brouillon pendant la saisie d'un AJOUT (jamais en
  // édition d'une transaction existante).
  useEffect(() => {
    // Le menu « + » ouvre le formulaire par l'adresse, sans `isFormOpen`.
    const isOpen = isFormOpen || searchParams.get('action') === 'new'
    if (!isOpen || transactionToEdit) return
    if (transactionDraftHasContent(formValues)) {
      saveFormDraft(TRANSACTION_DRAFT_KEY, formValues)
    }
  }, [isFormOpen, searchParams, transactionToEdit, formValues])

  const discardTransactionDraft = () => {
    clearFormDraft(TRANSACTION_DRAFT_KEY)
    setShowDraftNotice(false)
    setFormValues(getDefaultFormValues())
    setFormError('')
  }

  // Index d'auto-catégorisation (historique de l'utilisateur), recalculé quand
  // les transactions changent.
  const historyIndex = useMemo(
    () => buildHistoryIndex(allTransactions),
    [allTransactions],
  )
  const frequentTransactions = useMemo(
    () =>
      getFrequentTransactions(
        allTransactions,
        accounts.map((account) => account.id),
        localDateKey(),
      ),
    [allTransactions, accounts],
  )
  const suggestCategoryForTitle = useCallback(
    (title: string, type: TransactionType) => suggestCategory(title, historyIndex, type),
    [historyIndex],
  )

  const action = searchParams.get('action')
  const hasAccounts = accounts.length > 0
  const shouldShowForm = hasAccounts && (isFormOpen || action === 'new')
  // Un ancien mouvement reste modifiable même si son compte est clôturé depuis.
  const formAccounts = openAccounts(allAccounts, [
    transactionToEdit?.accountId,
    transactionToEdit?.toAccountId,
  ])
  const canSplit = !(
    transactionToEdit?.linkedDebtId ||
    transactionToEdit?.linkedSavingGoalId ||
    transactionToEdit?.linkedSinkingFundId
  )
  const displayedFormValues = normalizeFormValues(formValues, formAccounts, allTransactions)

  const totals = sumMovements(localTransactions)

  function clearActionParam() {
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.delete('action')
    setSearchParams(nextSearchParams, { replace: true })
  }

  function getAccountName(accountId?: string) {
    if (!accountId) {
      return 'Compte inconnu'
    }

    return (
      allAccounts.find((account) => account.id === accountId)?.name ??
      'Compte inconnu'
    )
  }

  const transactionCategoryOptions = budgetCategories.some((category) => {
    return category.id === 'transfer'
  })
    ? budgetCategories
    : [...budgetCategories, transferCategory]

  const filteredTransactions = filterMovements(localTransactions, filters, {
    accountName: getAccountName,
    categoryName: (category) => getTransactionCategory(category).name,
  })
  const selection = sumMovements(filteredTransactions)
  const hasActiveFilters = hasFilters(filters)

  // Pagination : réinitialise le nombre visible dès qu'un filtre change
  // (ajustement d'état pendant le rendu, sans effet).
  const filtersKey = JSON.stringify(filters)
  const [paginationKey, setPaginationKey] = useState(filtersKey)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  if (paginationKey !== filtersKey) {
    setPaginationKey(filtersKey)
    setVisibleCount(PAGE_SIZE)
  }

  const visibleTransactions = filteredTransactions.slice(0, visibleCount)
  const remainingCount = filteredTransactions.length - visibleTransactions.length

  function buildExportRows() {
    return buildTransactionRows(filteredTransactions, {
      getAccountName,
      getCategoryName: (transaction) =>
        getTransactionCategory(transaction.category).name,
    })
  }

  const exportSubtitle = hasActiveFilters
    ? 'Sélection filtrée de vos transactions'
    : 'Toutes vos transactions'

  function handleExportCsv() {
    if (filteredTransactions.length === 0) {
      return
    }

    exportTransactionsToCsv(buildExportRows())
  }

  function handleExportPdf() {
    if (filteredTransactions.length === 0) {
      return
    }

    const opened = exportTransactionsToPdf({
      rows: buildExportRows(),
      totals: selection,
      subtitle: exportSubtitle,
    })

    if (!opened) {
      setIsExportBlocked(true)
    }
  }

  function openForm() {
    if (!hasAccounts) {
      setFormError('Créez d’abord un compte avant d’ajouter une transaction.')

      if (action === 'new') {
        clearActionParam()
      }

      return
    }

    setTransactionToEdit(null)
    setFormValues(getDefaultFormValues())
    setFormError('')
    setIsFormOpen(true)
  }

  function openEditForm(transaction: Transaction) {
    setTransactionToEdit(transaction)
    setFormValues(getTransactionFormValues(transaction))
    setFormError('')
    setIsFormOpen(true)

    if (action === 'new') {
      clearActionParam()
    }
  }

  /** Argent rendu sur une dépense : même catégorie, même compte, le montant reste à ajuster. */
  function openRefundForm(transaction: Transaction) {
    setTransactionToEdit(null)
    setFormValues({
      ...getDefaultFormValues(),
      type: 'income',
      title: `Remboursement ${transaction.title}`,
      amount: transaction.amount.toFixed(2).replace('.', ','),
      category: transaction.category,
      // Compte clôturé depuis : celui des revenus est proposé à la place.
      accountId: accounts.some(({ id }) => id === transaction.accountId) ? transaction.accountId : '',
    })
    setFormError('')
    setShowDraftNotice(false)
    setIsFormOpen(true)
  }

  function closeForm() {
    // Fermeture volontaire (croix / annuler) = abandon → on efface le brouillon.
    clearFormDraft(TRANSACTION_DRAFT_KEY)
    setShowDraftNotice(false)
    setIsFormOpen(false)
    setTransactionToEdit(null)
    setFormValues(getDefaultFormValues())
    setFormError('')

    if (action === 'new') {
      clearActionParam()
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const currentFormValues = normalizeFormValues(formValues, formAccounts, allTransactions)
    let title = currentFormValues.title.trim()
    const amount = parseAmount(currentFormValues.amount)

    if (!hasAccounts) {
      setFormError('Créez d’abord un compte avant d’ajouter une transaction.')
      return
    }

    if (currentFormValues.type !== 'transfer' && !title) {
      setFormError('Ajoutez un titre pour la transaction.')
      return
    }

    if (currentFormValues.type === 'transfer' && !title) {
      title = 'Virement entre comptes'
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Ajoutez un montant valide supérieur à 0.')
      return
    }

    if (!currentFormValues.accountId) {
      setFormError(
        currentFormValues.type === 'transfer'
          ? 'Choisissez le compte source.'
          : 'Choisissez un compte pour cette transaction.',
      )
      return
    }

    if (currentFormValues.type === 'transfer') {
      if (formAccounts.length < 2) {
        setFormError('Il faut au moins deux comptes pour faire un virement.')
        return
      }

      if (!currentFormValues.toAccountId) {
        setFormError('Choisissez le compte destination.')
        return
      }

      if (currentFormValues.toAccountId === currentFormValues.accountId) {
        setFormError(
          'Le compte source et le compte destination doivent être différents.',
        )
        return
      }
    }

    if (!currentFormValues.date) {
      setFormError('Choisissez une date.')
      return
    }

    const parts = currentFormValues.type === 'expense' && canSplit ? (currentFormValues.parts ?? []) : []
    const nameOf = (id: Transaction['category']) => getTransactionCategory(id).name
    const partsProblem = splitProblem(amount, parts, nameOf)
    if (partsProblem) {
      setFormError(partsProblem)
      return
    }

    const nextTransaction: Transaction = {
      id: transactionToEdit?.id ?? createTransactionId(),
      title,
      amount: restAfterParts(amount, parts),
      type: currentFormValues.type,
      category:
        currentFormValues.type === 'transfer'
          ? 'transfer'
          : currentFormValues.category,
      accountId: currentFormValues.accountId,
      toAccountId:
        currentFormValues.type === 'transfer'
          ? currentFormValues.toAccountId
          : undefined,
      linkedDebtId: transactionToEdit?.linkedDebtId,
      linkedSavingGoalId: transactionToEdit?.linkedSavingGoalId,
      linkedSinkingFundId: transactionToEdit?.linkedSinkingFundId,
      date: currentFormValues.date,
      note: currentFormValues.note.trim() || undefined,
      isRecurring:
        currentFormValues.type === 'transfer'
          ? false
          : currentFormValues.isRecurring,
    }

    // Un mouvement modifié est réduit d'abord : si le réseau manque, rien n'a
    // bougé. Une partie notée sort du formulaire, réessayer ne la double pas.
    async function saveAll() {
      const saveMain = () =>
        transactionToEdit ? updateTransaction(nextTransaction) : addTransaction(nextTransaction)
      if (transactionToEdit) {
        const problem = await saveMain()
        if (problem) return problem
      }
      for (const part of parts) {
        const problem = await addTransaction({
          ...nextTransaction,
          id: createTransactionId(),
          title: partTitle(title, nameOf(part.category)),
          amount: parseAmount(part.amount),
          category: part.category,
        })
        if (problem) return problem
        setFormValues((current) => withoutSavedPart(current, part.id))
      }
      return transactionToEdit ? '' : saveMain()
    }

    const isSaved = await save(saveAll, setFormError)
    if (!isSaved) return

    if (!transactionToEdit) {
      burstAtCenter(
        nextTransaction.type === 'income'
          ? ['🪙', '💶', '✨']
          : nextTransaction.type === 'transfer'
            ? ['🔁', '🪙']
            : ['💸', '🧾', '✨'],
      )
    }

    closeForm()
  }

  function confirmDeleteTransaction() {
    if (!transactionToDelete) {
      return
    }

    deleteTransaction(transactionToDelete.id)
    setTransactionToDelete(null)
  }

  const deleteDescription =
    transactionToDelete?.type === 'transfer'
      ? `Vous êtes sur le point de supprimer «\u00a0${transactionToDelete.title}\u00a0». Le virement entre «\u00a0${getAccountName(
          transactionToDelete.accountId,
        )}\u00a0» et «\u00a0${getAccountName(
          transactionToDelete.toAccountId,
        )}\u00a0» sera annulé et les soldes seront corrigés.`
      : `Vous êtes sur le point de supprimer «\u00a0${
          transactionToDelete?.title ?? ''
        }\u00a0». Le solde du compte «\u00a0${getAccountName(
          transactionToDelete?.accountId,
        )}\u00a0» sera automatiquement corrigé.`

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden border-teal-200 bg-teal-100 rounded-3xl shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="pop-eyebrow">
                Transactions
              </p>

              <h1 className="pop-title mt-2">
                Tous vos mouvements d’argent
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                Retrouvez vos revenus, vos dépenses, vos abonnements et vos
                virements. Les virements déplacent l’argent entre deux comptes
                sans fausser vos revenus ni vos dépenses.
              </p>
            </div>

            {hasAccounts ? (
              <div className="flex w-fit flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsImportOpen(true)}
                  className="pop-btn pop-btn-secondary"
                >
                  <FileUp className="h-4 w-4" />
                  Importer
                </button>

                <button
                  type="button"
                  onClick={openForm}
                  className="pop-btn pop-btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  Nouvelle transaction
                </button>
              </div>
            ) : (
              <Link
                to="/comptes"
                className="pop-btn pop-btn-primary"
              >
                <Plus className="h-4 w-4" />
                Créer un compte
              </Link>
            )}
          </div>
        </div>
      </section>

      {!hasAccounts && <NoAccountWarning />}

      {hasAccounts && allTransactions.length === 0 && (
        <section className="rounded-3xl bg-white p-8 text-center shadow-sm">
          <Mipop nom="ticket" pose="base" decoratif className="mx-auto h-36 w-auto sm:h-48" />

          <h2 className="mt-4 text-xl text-slate-950">
            Notez votre première dépense
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-600">
            Vous pouvez aussi importer le relevé de votre banque avec le bouton
            «&nbsp;Importer&nbsp;».
          </p>
        </section>
      )}

      {allTransactions.length > 0 && (
        <>
          <section className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
            <StatCard
              title="Nombre total"
              value={String(localTransactions.length)}
              description={`${totals.transfers} virement${
                totals.transfers > 1 ? 's' : ''
              } interne${totals.transfers > 1 ? 's' : ''}`}
              icon={<ReceiptText className="h-5 w-5" />}
              variant="emerald"
            />

            <StatCard
              title="Revenus"
              value={formatCurrency(totals.income)}
              description="Total des entrées d’argent"
              icon={<ArrowUpRight className="h-5 w-5" />}
              variant="blue"
            />

            <StatCard
              title="Dépenses"
              value={formatCurrency(totals.expenses)}
              description="Sans l’argent mis de côté"
              icon={<ArrowDownLeft className="h-5 w-5" />}
              variant="rose"
            />

            <StatCard
              title="Solde net"
              value={formatCurrency(totals.net)}
              description="Revenus moins dépenses"
              icon={<ArrowRightLeft className="h-5 w-5" />}
              variant="amber"
            />
          </section>

          <SetAsideLine setAside={totals.setAside} />

          <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <p className="pop-eyebrow">
                  Recherche et filtres
                </p>

                <h2 className="mt-1 text-slate-950 text-2xl">
                  Trouver une transaction
                </h2>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => changeFilters(NO_FILTERS)}
                  className="pop-btn pop-btn-secondary pop-btn-sm"
                >
                  <XCircle className="h-4 w-4" />
                  Réinitialiser
                </button>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />

                <input
                  value={filters.search}
                  onChange={(event) => changeFilters({ search: event.target.value })}
                  aria-label="Rechercher une transaction"
                  placeholder="Nom, note, montant, compte…"
                  className="pop-field pl-12 pr-4"
                />
              </label>

              <label className="relative block">
                <Filter className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />

                <select
                  aria-label="Filtrer par type"
                  value={filters.type}
                  onChange={(event) =>
                    changeFilters({ type: event.target.value as MovementFilters['type'] })
                  }
                  className="pop-field pl-12 pr-4"
                >
                  <option value="all">Tous les types</option>
                  <option value="income">Revenus</option>
                  <option value="expense">Dépenses</option>
                  <option value="saved">Mis de côté</option>
                  <option value="transfer">Virements</option>
                </select>
              </label>

              <label className="relative block">
                <ReceiptText className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />

                <select
                  aria-label="Filtrer par catégorie"
                  value={filters.category}
                  onChange={(event) =>
                    changeFilters({ category: event.target.value as MovementFilters['category'] })
                  }
                  className="pop-field pl-12 pr-4"
                >
                  <option value="all">Toutes les catégories</option>

                  {transactionCategoryOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.emoji} {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="relative block">
                <CalendarDays className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />

                <select
                  aria-label="Trier les transactions"
                  value={filters.sort}
                  onChange={(event) =>
                    changeFilters({ sort: event.target.value as SortOption })
                  }
                  className="pop-field pl-12 pr-4"
                >
                  <option value="newest">Plus récentes</option>
                  <option value="oldest">Plus anciennes</option>
                  <option value="highest">Montant le plus élevé</option>
                  <option value="lowest">Montant le plus faible</option>
                </select>
              </label>
            </div>

            {allAccounts.length > 1 && (
              <select
                aria-label="Filtrer par compte"
                value={filters.accountId}
                onChange={(event) => changeFilters({ accountId: event.target.value })}
                className="pop-field mt-3 md:max-w-sm"
              >
                <option value="">Tous les comptes</option>
                {sortAccounts(allAccounts).map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.emoji} {account.name}
                  </option>
                ))}
              </select>
            )}

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className="block">
                <span className="mb-1 block px-1 text-xs font-bold text-slate-500">
                  Du
                </span>

                <input
                  type="date"
                  value={filters.from}
                  max={filters.to || undefined}
                  onChange={(event) => changeFilters({ from: event.target.value })}
                  aria-label="Date de début"
                  className="pop-field"
                />
              </label>

              <label className="block">
                <span className="mb-1 block px-1 text-xs font-bold text-slate-500">
                  Au
                </span>

                <input
                  type="date"
                  value={filters.to}
                  min={filters.from || undefined}
                  onChange={(event) => changeFilters({ to: event.target.value })}
                  aria-label="Date de fin"
                  className="pop-field"
                />
              </label>

              <label className="block">
                <span className="mb-1 block px-1 text-xs font-bold text-slate-500">
                  Montant min ({getCurrency().symbol})
                </span>

                <input
                  type="text"
                  inputMode="decimal"
                  value={filters.min}
                  onChange={(event) => changeFilters({ min: event.target.value })}
                  placeholder="0"
                  aria-label="Montant minimum"
                  className="pop-field"
                />
              </label>

              <label className="block">
                <span className="mb-1 block px-1 text-xs font-bold text-slate-500">
                  Montant max ({getCurrency().symbol})
                </span>

                <input
                  type="text"
                  inputMode="decimal"
                  value={filters.max}
                  onChange={(event) => changeFilters({ max: event.target.value })}
                  placeholder="—"
                  aria-label="Montant maximum"
                  className="pop-field"
                />
              </label>
            </div>
          </section>

          <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="pop-eyebrow">
                  Liste des transactions
                </p>

                <h2 className="mt-1 text-slate-950 text-2xl">
                  {filteredTransactions.length} résultat
                  {filteredTransactions.length > 1 ? 's' : ''}
                </h2>

                {hasActiveFilters && filteredTransactions.length > 0 && (
                  <p className="mt-1 text-sm font-bold text-slate-700">
                    {[
                      selection.expenses > 0 && `${formatCurrency(selection.expenses)} dépensés`,
                      selection.setAside.total !== 0 &&
                        `${formatCurrency(Math.abs(selection.setAside.total))} ${
                          selection.setAside.total > 0 ? 'mis de côté' : 'repris de votre épargne'
                        }`,
                      selection.income > 0 && `${formatCurrency(selection.income)} reçus`,
                      selection.transfers > 0 &&
                        `${selection.transfers} virement${selection.transfers > 1 ? 's' : ''}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}

                <p className="mt-1 text-sm text-slate-500">
                  {hasActiveFilters
                    ? 'Export limité à votre sélection filtrée.'
                    : 'Exportez vos données comme dans un tableur.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filteredTransactions.length === 0}
                  className="pop-btn pop-btn-secondary"
                >
                  <Download className="h-4 w-4" />
                  Exporter CSV
                </button>

                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={filteredTransactions.length === 0}
                  className="pop-btn pop-btn-secondary"
                >
                  <Printer className="h-4 w-4" />
                  Exporter PDF
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {filteredTransactions.length > 0 ? (
                <>
                  {visibleTransactions.map((transaction) => (
                    <TransactionCard
                      key={transaction.id}
                      transaction={transaction}
                      accountName={getAccountName(transaction.accountId)}
                      toAccountName={getAccountName(transaction.toAccountId)}
                      waiting={
                        refusedIds.includes(transaction.id)
                          ? 'refused'
                          : waitingIds.includes(transaction.id)
                            ? 'waiting'
                            : undefined
                      }
                      onEditRequest={openEditForm}
                      onRefundRequest={openRefundForm}
                      onDeleteRequest={setTransactionToDelete}
                    />
                  ))}

                  {remainingCount > 0 && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleCount((current) => current + PAGE_SIZE)
                        }
                        className="pop-btn pop-btn-secondary"
                      >
                        Voir plus de transactions ({remainingCount} restante
                        {remainingCount > 1 ? 's' : ''})
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-3xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                  <p className="text-3xl">🔎</p>

                  <h3 className="mt-3 text-lg text-slate-950">
                    Aucune transaction trouvée
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    Essayez de modifier votre recherche ou de réinitialiser les filtres.
                  </p>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {shouldShowForm && (
        <TransactionFormModal
          isSaving={isSaving}
          formValues={displayedFormValues}
          formError={formError}
          accounts={formAccounts}
          transactions={allTransactions}
          isEditing={Boolean(transactionToEdit)}
          canSplit={canSplit}
          showDraftNotice={showDraftNotice}
          onDiscardDraft={discardTransactionDraft}
          onClose={closeForm}
          onSubmit={handleSubmit}
          onChange={setFormValues}
          suggestCategoryFor={suggestCategoryForTitle}
          frequentTransactions={frequentTransactions}
        />
      )}

      {transactionToDelete && (
        <ConfirmActionModal
          eyebrow="Suppression"
          title="Supprimer cette transaction ?"
          description={deleteDescription}
          confirmLabel="Supprimer la transaction"
          cancelLabel="Annuler"
          icon={<Trash2 className="h-5 w-5" />}
          variant="danger"
          onCancel={() => setTransactionToDelete(null)}
          onConfirm={confirmDeleteTransaction}
        />
      )}

      {isExportBlocked && (
        <ConfirmActionModal
          eyebrow="Export PDF"
          title="Fenêtre d’impression bloquée"
          description="Votre navigateur a bloqué la fenêtre d’impression. Autorisez les pop-ups pour ce site, puis relancez l’export."
          confirmLabel="J’ai compris"
          cancelLabel="Fermer"
          variant="warning"
          onCancel={() => setIsExportBlocked(false)}
          onConfirm={() => setIsExportBlocked(false)}
        />
      )}

      {isImportOpen && (
        <ImportTransactionsModal
          accounts={accounts}
          existingTransactions={allTransactions}
          onImport={async (transactions) => {
            for (const transaction of transactions) {
              const problem = await addTransaction(transaction)
              if (problem) return problem
            }
            return ''
          }}
          onClose={() => setIsImportOpen(false)}
        />
      )}
    </div>
  )
}
