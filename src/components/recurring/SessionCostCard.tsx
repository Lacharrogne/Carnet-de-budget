import { useEffect, useMemo, useState } from 'react'
import { Dumbbell } from 'lucide-react'

import { SPORT_APP_URL } from '../../config/subscription'
import { useAuth } from '../../context/useAuth'
import { useDemoMode } from '../../context/DemoModeContext'
import { supabase } from '../../lib/supabaseClient'
import {
  countMatchingSessions,
  findSportMemberships,
  getCostPerSession,
  getMonthToDateRange,
} from '../../lib/sessionCost'
import type { RecurringPayment } from '../../types/budget'
import { formatCurrency } from '../../utils/formatCurrency'

/** Séances fictives du mode démo (aucune lecture en base sans compte). */
const DEMO_SPORTS = ['musculation', 'musculation', 'hiit', 'musculation', 'course', 'musculation', 'hiit']

type SessionCostCardProps = {
  recurringPayments: RecurringPayment[]
}

/**
 * « Combien me coûte vraiment chaque séance ? » — pont budget → sport.
 * Lit les séances du mois dans le Carnet de sport (lecture seule) ; en cas
 * d'échec de lecture, la carte ne s'affiche pas plutôt que d'afficher un
 * chiffre faux.
 */
export default function SessionCostCard({ recurringPayments }: SessionCostCardProps) {
  const { user } = useAuth()
  const { isDemo } = useDemoMode()
  const userId = user?.id ?? null
  const memberships = useMemo(
    () => findSportMemberships(recurringPayments),
    [recurringPayments],
  )
  const hasMembership = memberships.length > 0

  const [fetched, setFetched] = useState<{ userId: string; sports: string[] } | null>(null)

  useEffect(() => {
    if (!userId || !hasMembership) return
    let ignore = false
    const { from, to } = getMonthToDateRange()

    supabase
      .from('workouts')
      .select('sport')
      .gte('date', from)
      .lte('date', to)
      .then(({ data, error }) => {
        if (ignore || error || !data) return
        setFetched({ userId, sports: data.map((row) => String(row.sport)) })
      })

    return () => {
      ignore = true
    }
  }, [userId, hasMembership])

  const sports = isDemo
    ? DEMO_SPORTS
    : fetched && fetched.userId === userId
      ? fetched.sports
      : null

  if (!hasMembership || sports === null) return null

  return (
    <section className="rounded-[2rem] border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-emerald-50 p-6 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
          <Dumbbell className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-sky-700">Avec le Carnet de sport</p>
          <h2 className="mt-1 text-2xl font-black text-slate-950">
            Le vrai prix de vos séances
          </h2>
        </div>
      </div>

      <ul className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
        {memberships.map(({ payment, kind }) => {
          const sessions = countMatchingSessions(sports, kind)
          const cost = getCostPerSession(payment.amount, sessions)
          const nextCost = getCostPerSession(payment.amount, sessions + 1)

          return (
            <li key={payment.id} className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
              <p className="truncate text-sm font-bold text-stone-600">
                {payment.title} · {formatCurrency(payment.amount)} / mois
              </p>

              {cost !== null ? (
                <>
                  <p className="mt-2 text-3xl font-black text-slate-950">
                    {formatCurrency(cost)}
                    <span className="text-base font-bold text-stone-500"> la séance</span>
                  </p>
                  <p className="mt-2 text-sm leading-6 text-stone-600">
                    {sessions} séance{sessions > 1 ? 's' : ''} ({kind.label}) notée
                    {sessions > 1 ? 's' : ''} ce mois-ci
                    {isDemo ? ' (exemple)' : ''}.
                    {nextCost !== null && ` Une de plus et elle tombe à ${formatCurrency(nextCost)}.`}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm leading-6 text-stone-600">
                  Aucune séance ({kind.label}) notée ce mois-ci : l’abonnement
                  attend sa première. Chaque séance fera baisser son coût.
                </p>
              )}
            </li>
          )
        })}
      </ul>

      <a
        href={`${SPORT_APP_URL}/workouts/new`}
        target="_blank"
        rel="noopener"
        className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-sky-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-sky-800"
      >
        Noter une séance dans le Carnet de sport
      </a>
    </section>
  )
}
