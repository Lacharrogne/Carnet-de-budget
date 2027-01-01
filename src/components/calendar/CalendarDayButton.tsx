import { isExpenseRefund, isSetAside } from '../../lib/spending'
import { type CalendarDay } from './calendarHelpers'

export function CalendarDayButton({
  day,
  isSelected,
  onSelect,
}: {
  day: CalendarDay
  isSelected: boolean
  onSelect: () => void
}) {
  const incomeCount = day.transactions.filter((transaction) => {
    return transaction.type === 'income' && !isSetAside(transaction) && !isExpenseRefund(transaction)
  }).length

  const refundCount = day.transactions.filter(isExpenseRefund).length

  const expenseCount = day.transactions.filter((transaction) => {
    return transaction.type === 'expense' && !isSetAside(transaction)
  }).length

  const setAsideCount = day.transactions.filter(isSetAside).length

  const transferCount = day.transactions.filter((transaction) => {
    return transaction.type === 'transfer'
  }).length

  const recurringCount = day.recurringPayments.length
  const itemCount = day.transactions.length + day.recurringPayments.length

  const firstTransaction = day.transactions[0]
  const firstRecurringPayment = day.recurringPayments[0]
  const firstLabel = firstTransaction?.title ?? firstRecurringPayment?.title

  if (!day.isCurrentMonth) {
    return (
      <div className="min-h-24 rounded-2xl border border-transparent bg-transparent md:min-h-32" />
    )
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`min-h-[4.25rem] rounded-2xl border p-1.5 text-left transition md:min-h-32 md:rounded-2xl md:p-3 ${
        isSelected
          ? 'border-emerald-300 bg-emerald-50 shadow-sm'
          : 'border-stone-200 bg-white hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-1 md:gap-2">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black md:h-9 md:w-9 md:text-sm ${
            day.isToday
              ? 'bg-[var(--brand)] text-slate-900'
              : 'bg-stone-50 text-slate-800'
          }`}
        >
          {day.dayNumber}
        </span>

        {itemCount > 0 && (
          <span className="hidden h-7 min-w-7 items-center justify-center rounded-full bg-stone-50 px-2 text-xs font-black text-slate-500 md:flex">
            {itemCount}
          </span>
        )}
      </div>

      {itemCount > 0 && (
        <div className="mt-2 space-y-2 md:mt-4">
          <div className="flex flex-wrap gap-1">
            {incomeCount > 0 && (
              <span className="h-2 w-2 rounded-full bg-emerald-500 md:h-3 md:w-3" />
            )}

            {refundCount > 0 && (
              <span className="h-2 w-2 rounded-full border-2 border-emerald-500 bg-white md:h-3 md:w-3 md:border-[3px]" />
            )}

            {expenseCount > 0 && (
              <span className="h-2 w-2 rounded-full bg-rose-500 md:h-3 md:w-3" />
            )}

            {setAsideCount > 0 && (
              <span className="h-2 w-2 rounded-full bg-violet-500 md:h-3 md:w-3" />
            )}

            {transferCount > 0 && (
              <span className="h-2 w-2 rounded-full bg-blue-500 md:h-3 md:w-3" />
            )}

            {recurringCount > 0 && (
              <span className="h-2 w-2 rounded-full bg-amber-400 md:h-3 md:w-3" />
            )}
          </div>

          {firstLabel && (
            <p className="hidden line-clamp-1 text-xs font-black text-slate-600 md:block">
              {firstLabel}
            </p>
          )}
        </div>
      )}
    </button>
  )
}
