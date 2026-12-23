import { type FinancialHealth, healthTierStyles } from './dashboardHelpers'

export function HealthScoreCard({ health }: { health: FinancialHealth }) {
  const styles = healthTierStyles[health.tier]
  const radius = 32
  const circumference = 2 * Math.PI * radius
  const dash = (health.score / 100) * circumference

  return (
    <div
      data-burst="💚,🪙,✨"
      className="flex items-center gap-4 bg-white rounded-3xl shadow-sm p-5 md:p-6"
    >
      <div className="relative flex h-[5.5rem] w-[5.5rem] shrink-0 items-center justify-center">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            strokeWidth="8"
            className={styles.track}
            stroke="currentColor"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            className={styles.ring}
            stroke="currentColor"
            strokeDasharray={`${dash} ${circumference}`}
          />
        </svg>

        <div className="absolute flex flex-col items-center">
          <span className="text-2xl font-black leading-none text-slate-950">
            {health.score}
          </span>
          <span className="text-[0.6rem] font-bold uppercase tracking-wide text-slate-500">
            / 100
          </span>
        </div>
      </div>

      <div className="min-w-0">
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${styles.chip}`}
        >
          <span className={`h-2 w-2 rounded-full ${styles.dot}`} />
          Santé financière
        </div>

        <p className="mt-2 font-display text-lg font-semibold text-slate-950">
          {health.label}
        </p>

        <p className="mt-1 text-xs leading-5 text-slate-500">
          {health.message}
        </p>
      </div>
    </div>
  )
}
