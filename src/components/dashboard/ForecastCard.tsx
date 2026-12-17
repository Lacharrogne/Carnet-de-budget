import { Link } from 'react-router'
import { LineChart } from 'lucide-react'
import { type EndOfMonthForecast } from '../../services/budgetStatsService'
import { formatCurrency, formatOutflow } from '../../utils/formatCurrency'
import { forecastToneStyles } from './dashboardHelpers'
import { SectionHeader } from './SectionHeader'

export function ForecastCard({ forecast }: { forecast: EndOfMonthForecast }) {
  const styles = forecastToneStyles[forecast.tone]
  const monthProgress = Math.round(
    (forecast.daysElapsed / forecast.daysInMonth) * 100,
  )

  const breakdown = [
    {
      label: 'Rythme quotidien',
      value: formatCurrency(forecast.dailyPace),
      hint: 'dépenses du quotidien par jour',
    },
    {
      label: 'Charges fixes à venir',
      value: formatOutflow(forecast.upcomingRecurring),
      hint: 'd’ici la fin du mois',
    },
    ...(forecast.upcomingRecurringIncome > 0
      ? [
          {
            label: 'Revenus à venir',
            value: `+${formatCurrency(forecast.upcomingRecurringIncome)}`,
            hint: 'salaire et revenus récurrents attendus',
          },
        ]
      : []),
    {
      label: 'Dépenses restantes estimées',
      value: formatOutflow(forecast.projectedRemainingExpenses),
      hint: 'rythme + charges fixes',
    },
    {
      label: 'Résultat du mois projeté',
      value: formatCurrency(forecast.projectedMonthResult),
      hint: 'revenus - dépenses estimées',
    },
  ]

  return (
    <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm">
      <SectionHeader
        eyebrow="Prévision"
        title="Votre fin de mois, anticipée"
        icon={<LineChart className="h-5 w-5" />}
        action={
          <Link
            to="/calendrier"
            className="hidden rounded-full bg-stone-100 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-stone-200 md:inline-flex"
          >
            Calendrier
          </Link>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className={`rounded-[1.75rem] border p-5 ${styles.panel}`}>
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${styles.chip}`}
          >
            <span className={`h-2 w-2 rounded-full ${styles.dot}`} />
            {forecast.label}
          </div>

          <p className="mt-3 text-sm font-semibold text-slate-500">
            Argent disponible estimé en fin de mois
          </p>

          <p
            className={`tabular mt-1 text-4xl font-black tracking-tight ${styles.amount}`}
          >
            {formatCurrency(forecast.projectedEndBalance)}
          </p>

          <p className="mt-3 text-sm leading-6 text-slate-600">
            {forecast.message}
          </p>

          <div className="mt-5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>
                Jour {forecast.daysElapsed} sur {forecast.daysInMonth}
              </span>
              <span>
                {forecast.daysRemaining} jour
                {forecast.daysRemaining > 1 ? 's' : ''} restant
                {forecast.daysRemaining > 1 ? 's' : ''}
              </span>
            </div>

            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/70">
              <div
                className={`h-full rounded-full ${styles.bar}`}
                style={{ width: `${Math.max(monthProgress, 3)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {breakdown.map((item) => (
            <div
              key={item.label}
              className="rounded-[1.5rem] border border-stone-100 bg-stone-50 p-4"
            >
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                {item.label}
              </p>
              <p className="tabular mt-2 text-xl font-black text-slate-950">
                {item.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{item.hint}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-4 text-xs leading-5 text-slate-500">
        Estimation basée sur votre rythme de dépenses du mois, vos charges fixes
        et vos revenus récurrents encore attendus d’ici la fin du mois.
      </p>
    </section>
  )
}
