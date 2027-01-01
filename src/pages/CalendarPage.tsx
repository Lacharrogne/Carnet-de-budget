import { sumIncome, sumSetAside, sumSpent } from '../lib/spending'
import { dueDateIn, isHandledIn } from '../lib/recurringDue'
import { fallsInMonth } from '../lib/recurringFrequency'
import { getUpcoming, UPCOMING_DAYS } from '../lib/upcoming'
import { useState } from 'react'
import { Link } from 'react-router'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Landmark,
  Plus,
  ReceiptText,
  Repeat2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useBudgetData } from '../context/useBudgetData'
import { useHolderFilter } from '../context/useHolderFilter'
import { filterByAccountHolder, filterTransactionsByHolder } from '../lib/holderFilter'
import { formatCurrency } from '../utils/formatCurrency'
import StatCard from '../components/ui/StatCard'
import { SetAsideLine } from '../components/ui/SetAsideLine'
import {
  getTodayKey,
  getMonthKey,
  getMonthLabel,
  createRecurringPaymentCalendarItem,
  createTransactionCalendarItem,
  getCalendarDays,
  getDateKey,
  weekDays,
  getDateLabel,
} from '../components/calendar/calendarHelpers'
import { EmptyCalendarGuide } from '../components/calendar/EmptyCalendarGuide'
import { CalendarDayButton } from '../components/calendar/CalendarDayButton'
import { CalendarItemCard } from '../components/calendar/CalendarItemCard'

const UPCOMING_SHOWN = 6

export default function CalendarPage() {
  const { accounts, transactions, recurringPayments } = useBudgetData()
  const { selectedHolder } = useHolderFilter()

  // Filtre global « par personne » : on ne garde que les transactions et les
  // charges fixes rattachées aux comptes du titulaire sélectionné.
  const holderTransactions = filterTransactionsByHolder(
    transactions,
    accounts,
    selectedHolder,
  )

  const holderRecurringPayments = filterByAccountHolder(
    recurringPayments,
    accounts,
    selectedHolder,
  )

  const today = new Date()
  const [monthDate, setMonthDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1),
  )
  const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey())

  const [showsAllUpcoming, setShowsAllUpcoming] = useState(false)

  const hasAccounts = accounts.length > 0

  const activeRecurringPayments = holderRecurringPayments.filter((payment) => {
    return payment.isActive
  })

  const hasCalendarData =
    holderTransactions.length > 0 || activeRecurringPayments.length > 0

  const monthKey = getMonthKey(monthDate)
  const monthLabel = getMonthLabel(monthDate)

  const monthTransactions = holderTransactions.filter((transaction) => {
    return transaction.date.startsWith(monthKey)
  })

  // Une échéance déjà notée est dans les mouvements : ne pas la montrer deux fois.
  const plannedPayments = activeRecurringPayments.filter(
    (payment) => !isHandledIn(payment, monthKey, transactions),
  )

  const monthRecurringItems = plannedPayments.flatMap((payment) => {
    const dueDate = dueDateIn(payment, monthKey)
    return dueDate === null ? [] : [createRecurringPaymentCalendarItem(payment, dueDate)]
  })

  const selectedDayItems = [
    ...holderTransactions
      .filter((transaction) => transaction.date === selectedDateKey)
      .map(createTransactionCalendarItem),
    ...monthRecurringItems.filter((item) => item.dateKey === selectedDateKey),
  ].sort((firstItem, secondItem) => {
    return secondItem.amount - firstItem.amount
  })

  // Toujours à partir d'aujourd'hui, même quand un autre mois est affiché.
  const upcoming = getUpcoming(activeRecurringPayments, holderTransactions, getTodayKey(), transactions)
  const upcomingItems = [
    ...upcoming.movements.map(createTransactionCalendarItem),
    ...upcoming.dues.map(({ payment, dueDate }) => createRecurringPaymentCalendarItem(payment, dueDate)),
  ].sort((firstItem, secondItem) => firstItem.dateKey.localeCompare(secondItem.dateKey))
  const shownUpcoming = showsAllUpcoming ? upcomingItems : upcomingItems.slice(0, UPCOMING_SHOWN)

  const calendarDays = getCalendarDays(
    monthDate,
    holderTransactions,
    plannedPayments,
  )

  const activeDaysCount = new Set([
    ...monthTransactions.map((transaction) => transaction.date),
    ...monthRecurringItems.map((item) => item.dateKey),
  ]).size

  const monthlyIncome = sumIncome(monthTransactions)

  const monthlyExpenses = sumSpent(monthTransactions)
  const setAside = sumSetAside(monthTransactions)

  // Une charge annuelle ne compte que le mois où elle est prélevée, pour son vrai montant.
  const recurringAmount = activeRecurringPayments
    .filter((payment) => payment.type !== 'income' && fallsInMonth(payment, monthKey))
    .reduce((total, payment) => total + payment.amount, 0)

  function goToPreviousMonth() {
    const previousMonth = new Date(monthDate)
    previousMonth.setMonth(monthDate.getMonth() - 1)

    setMonthDate(previousMonth)
    setSelectedDateKey(getDateKey(previousMonth))
  }

  function goToNextMonth() {
    const nextMonth = new Date(monthDate)
    nextMonth.setMonth(monthDate.getMonth() + 1)

    setMonthDate(nextMonth)
    setSelectedDateKey(getDateKey(nextMonth))
  }

  function goToCurrentMonth() {
    const currentDate = new Date()

    setMonthDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), 1))
    setSelectedDateKey(getDateKey(currentDate))
  }

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden bg-orange-100 rounded-3xl shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="pop-eyebrow">
                Calendrier financier
              </p>

              <h1 className="pop-title mt-2">
                Visualisez votre mois
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                Retrouvez vos revenus, vos dépenses, vos virements et vos charges
                fixes par jour. Le calendrier est synchronisé avec les
                transactions et les abonnements enregistrés dans votre carnet.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={goToCurrentMonth}
                className="pop-btn pop-btn-secondary"
              >
                Aujourd’hui
              </button>

              <Link
                to={hasAccounts ? '/transactions?action=new' : '/comptes'}
                className="pop-btn pop-btn-primary"
              >
                <Plus className="h-4 w-4" />
                {hasAccounts ? 'Nouvelle transaction' : 'Créer un compte'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {!hasCalendarData && <EmptyCalendarGuide hasAccounts={hasAccounts} />}

      <section className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <StatCard
          title="Jours actifs"
          value={String(activeDaysCount)}
          description="Jours avec mouvement ou échéance"
          icon={<CalendarDays className="h-5 w-5" />}
          variant="emerald"
        />

        <StatCard
          title="Revenus"
          value={formatCurrency(monthlyIncome)}
          description="Entrées du mois"
          icon={<TrendingUp className="h-5 w-5" />}
          variant="blue"
        />

        <StatCard
          title="Dépenses"
          value={formatCurrency(monthlyExpenses)}
          description="Sans l’argent mis de côté"
          icon={<TrendingDown className="h-5 w-5" />}
          variant="rose"
        />

        <StatCard
          title="Charges fixes"
          value={formatCurrency(recurringAmount)}
          description="Prélevées ce mois-là"
          icon={<Repeat2 className="h-5 w-5" />}
          variant="amber"
        />
      </section>

      <SetAsideLine setAside={setAside} />

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_0.8fr]">
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="pop-eyebrow">
                Vue mensuelle
              </p>

              <h2 className="mt-1 text-slate-950 text-2xl">
                {monthLabel}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goToPreviousMonth}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-100 text-slate-600 transition hover:bg-stone-200 hover:text-slate-950"
                aria-label="Mois précédent"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={goToNextMonth}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-100 text-slate-600 transition hover:bg-stone-200 hover:text-slate-950"
                aria-label="Mois suivant"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-7 gap-1 md:gap-2">
            {weekDays.map((day) => (
              <div
                key={day}
                className="text-center text-xs font-black text-slate-500 md:text-sm"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 md:gap-2">
            {calendarDays.map((day) => (
              <CalendarDayButton
                key={day.dateKey}
                day={day}
                isSelected={day.dateKey === selectedDateKey}
                onSelect={() => setSelectedDateKey(day.dateKey)}
              />
            ))}
          </div>

          <div className="mt-6 flex flex-wrap gap-3 text-xs font-bold text-slate-500">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-emerald-500" />
              Revenu
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full border-[3px] border-emerald-500 bg-white" />
              Remboursement
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-rose-500" />
              Dépense
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-violet-500" />
              Mis de côté
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-blue-500" />
              Virement
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-amber-400" />
              Charge fixe
            </span>
          </div>
        </div>

        <div className="space-y-6">
          <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="pop-eyebrow">
                  Jour sélectionné
                </p>

                <h2 className="mt-1 text-slate-950 text-2xl">
                  {getDateLabel(selectedDateKey)}
                </h2>
              </div>

              <div className="rounded-2xl bg-stone-100 p-3 text-slate-600">
                <ReceiptText className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {selectedDayItems.length > 0 ? (
                selectedDayItems.map((item) => (
                  <CalendarItemCard key={item.id} item={item} />
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl">
                    ☕
                  </div>

                  <h3 className="mt-4 text-xl text-slate-950">
                    Rien de prévu
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Aucun mouvement enregistré sur cette journée.
                  </p>

                  <Link
                    to={hasAccounts ? '/transactions?action=new' : '/comptes'}
                    className="pop-btn pop-btn-primary mt-5"
                  >
                    {hasAccounts ? 'Ajouter un mouvement' : 'Créer un compte'}
                  </Link>
                </div>
              )}
            </div>
          </section>

          <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="pop-eyebrow">
                  À venir
                </p>

                <h2 className="mt-1 text-slate-950 text-2xl">
                  Prochains mouvements
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Sur les {UPCOMING_DAYS} prochains jours
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
                <Clock className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {upcomingItems.length > 0 ? (
                shownUpcoming.map((item) => (
                  <CalendarItemCard key={item.id} item={item} compact />
                ))
              ) : (
                <div className="rounded-2xl bg-stone-50 p-5">
                  <div className="flex items-start gap-3">
                    <div className="rounded-2xl bg-white p-3 text-slate-500">
                      {hasAccounts ? (
                        <CalendarDays className="h-5 w-5" />
                      ) : (
                        <Landmark className="h-5 w-5" />
                      )}
                    </div>

                    <div>
                      <p className="font-black text-slate-950">
                        Aucun mouvement à venir
                      </p>

                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        {hasAccounts
                          ? 'Ajoutez une transaction ou une charge fixe pour remplir le calendrier.'
                          : 'Créez d’abord un compte pour commencer à suivre votre mois.'}
                      </p>

                      <Link
                        to={hasAccounts ? '/abonnements?action=new' : '/comptes'}
                        className="pop-btn pop-btn-secondary pop-btn-sm mt-3"
                      >
                        {hasAccounts
                          ? 'Ajouter une charge fixe'
                          : 'Créer un compte'}
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {upcomingItems.length > UPCOMING_SHOWN && (
                <button
                  type="button"
                  onClick={() => setShowsAllUpcoming(!showsAllUpcoming)}
                  className="pop-btn pop-btn-secondary pop-btn-sm w-full"
                >
                  {showsAllUpcoming ? 'Montrer moins' : `Voir les ${upcomingItems.length} mouvements`}
                </button>
              )}
            </div>
          </section>
        </div>
      </section>
    </div>
  )
}
