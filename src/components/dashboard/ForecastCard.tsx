import { Link } from 'react-router'
import { LineChart } from 'lucide-react'
import { type EndOfMonthForecast } from '../../lib/endOfMonth'
import { formatCurrency, formatOutflow } from '../../utils/formatCurrency'
import { forecastToneStyles } from './dashboardHelpers'
import { SectionHeader } from '../ui/SectionHeader'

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
      hint: 'ou pas encore confirmées',
    },
    ...(forecast.upcomingSetAside > 0
      ? [
          {
            label: 'À mettre de côté',
            value: formatOutflow(forecast.upcomingSetAside),
            hint: 'versements fixes d’épargne à venir',
          },
        ]
      : []),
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
  ]

  return (
    <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
      <SectionHeader
        eyebrow="Prévision"
        title="Votre fin de mois"
        icon={<LineChart className="h-5 w-5" />}
        action={
          <Link
            to="/calendrier"
            className="pop-btn pop-btn-secondary pop-btn-sm hidden md:inline-flex"
          >
            Calendrier
          </Link>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className={`rounded-3xl border p-5 ${styles.panel}`}>
          <div className="flex flex-wrap gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${styles.chip}`}
            >
              <span className={`h-2 w-2 rounded-full ${styles.dot}`} />
              {forecast.label}
            </span>

            {forecast.isProvisional && (
              <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-600">
                Estimation provisoire
              </span>
            )}
          </div>

          <p className="mt-3 text-sm font-semibold text-slate-500">
            Argent restant estimé en fin de mois{forecast.excludesSavings ? ', sans l’épargne' : ''}
          </p>

          <p
            className={`tabular mt-1 text-4xl font-black tracking-tight ${styles.amount}`}
          >
            {formatCurrency(forecast.projectedEndBalance)}
          </p>

          <p className="mt-3 text-sm leading-6 text-slate-600">
            {forecast.message}
            {forecast.isProvisional &&
              ' Vous notez vos mouvements depuis moins de deux semaines : ce montant peut encore beaucoup bouger.'}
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

            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100/70">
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
              className={`rounded-2xl border border-stone-100 bg-stone-50 p-4 ${
                breakdown.length % 2 === 1 ? 'sm:[&:nth-child(3)]:col-span-2' : ''
              }`}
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

          <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4 sm:col-span-2">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Revenus et dépenses du mois
            </p>
            {forecast.flow !== 'no-income' && (
              <p className="tabular mt-2 text-xl font-black text-slate-950">
                {forecast.projectedMonthResult > 0 ? '+' : ''}
                {formatCurrency(forecast.projectedMonthResult)}
              </p>
            )}
            <p className="mt-1 text-sm leading-6 text-slate-600">{forecast.flowLabel}</p>
            {forecast.flow === 'no-income' && (
              <Link
                to="/transactions?action=new"
                state={{ isIncome: true }}
                className="pop-btn pop-btn-secondary pop-btn-sm mt-3"
              >
                Ajouter un revenu
              </Link>
            )}
          </div>
        </div>
      </div>

      <p className="mt-4 text-xs leading-5 text-slate-500">
        Estimation basée sur votre rythme de dépenses du mois, vos charges fixes
        et vos revenus récurrents encore attendus. «&nbsp;Large&nbsp;» ou
        «&nbsp;juste&nbsp;» compare ce qui resterait à un mois de dépenses habituel, soit{' '}
        {formatCurrency(forecast.usualMonth)}.
      </p>
    </section>
  )
}
