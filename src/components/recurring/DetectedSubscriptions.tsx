import { Plus, SearchCheck, X } from 'lucide-react'
import { getCategoryById } from '../../services/budgetStatsService'
import {
  getCandidateEmoji,
  type SubscriptionCandidate,
} from '../../services/subscriptionDetectionService'
import { formatCurrency } from '../../utils/formatCurrency'

export function DetectedSubscriptions({
  candidates,
  getAccountName,
  onAdd,
  onDismiss,
}: {
  candidates: SubscriptionCandidate[]
  getAccountName: (accountId: string) => string
  onAdd: (candidate: SubscriptionCandidate) => void
  onDismiss: (key: string) => void
}) {
  if (candidates.length === 0) {
    return null
  }

  return (
    <section className="overflow-hidden bg-emerald-50 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="pop-eyebrow">
            Détecté pour vous
          </p>

          <h2 className="mt-1 text-slate-950 text-2xl">
            Abonnements repérés dans vos dépenses
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Ces dépenses reviennent régulièrement. Ajoutez-les à vos charges
            fixes, ou ignorez celles qui n’en sont pas.
          </p>
        </div>

        <div className="hidden rounded-2xl bg-emerald-100 p-3 text-emerald-700 sm:block">
          <SearchCheck className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
        {candidates.map((candidate) => (
          <article
            key={candidate.key}
            className="flex flex-col gap-4 p-4 rounded-2xl border border-stone-200 bg-white"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-2xl">
                  {getCandidateEmoji(candidate)}
                </div>

                <div className="min-w-0">
                  <p className="truncate font-black text-slate-950">
                    {candidate.title}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    Vu {candidate.occurrences} fois sur {candidate.monthsCount}{' '}
                    mois · le {candidate.dayOfMonth} du mois
                  </p>
                </div>
              </div>

              <p className="tabular shrink-0 text-right font-black text-slate-950">
                {formatCurrency(candidate.amount)}
                <span className="block text-xs font-semibold text-slate-500">
                  ~{formatCurrency(candidate.yearlyEstimate)} / an
                </span>
              </p>
            </div>

            <p className="text-xs text-slate-500">
              {getCategoryById(candidate.category).name} ·{' '}
              {getAccountName(candidate.accountId)}
            </p>

            <div className="mt-auto flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onAdd(candidate)}
                className="pop-btn pop-btn-primary pop-btn-sm"
              >
                <Plus className="h-4 w-4" />
                Ajouter en charge fixe
              </button>

              <button
                type="button"
                onClick={() => onDismiss(candidate.key)}
                className="pop-btn pop-btn-secondary pop-btn-sm"
              >
                <X className="h-4 w-4" />
                Ignorer
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
