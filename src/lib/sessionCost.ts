import type { RecurringPayment } from '../types/budget'

/**
 * Pont budget → sport : « combien me coûte vraiment chaque séance ? »
 *
 * On repère les abonnements sportifs parmi les charges fixes (par leur nom),
 * puis on divise leur montant mensuel par le nombre de séances notées ce
 * mois-ci dans le Carnet de sport (table `workouts`, lue sans jamais écrire).
 */

/** Catégories du Carnet de sport (colonne `workouts.sport`). */
export type SportCategory =
  | 'musculation' | 'course' | 'trail' | 'marche' | 'randonnee' | 'velo'
  | 'vtt' | 'natation' | 'hiit' | 'yoga' | 'escalade' | 'autre'

type SportMembershipKind = {
  id: 'pool' | 'climbing' | 'yoga' | 'gym'
  label: string
  keywords: RegExp
  sports: readonly SportCategory[]
}

/** Ordre important : du plus précis au plus général. */
const MEMBERSHIP_KINDS: readonly SportMembershipKind[] = [
  {
    id: 'pool',
    label: 'natation',
    keywords: /piscine|aqua|natation|nage/,
    sports: ['natation'],
  },
  {
    id: 'climbing',
    label: 'escalade',
    keywords: /escalade|grimpe|climb|\bbloc\b|arkose|vertical art/,
    sports: ['escalade'],
  },
  {
    id: 'yoga',
    label: 'yoga',
    keywords: /yoga|pilates/,
    sports: ['yoga'],
  },
  {
    id: 'gym',
    label: 'musculation, HIIT…',
    keywords:
      /salle de sport|salle de gym|fitness|\bgym\b|basic[\s-]?fit|keep ?cool|orange bleue|neoness|crossfit|muscu|on air|magic form|club sportif|abonnement sport|\bsport\b/,
    sports: ['musculation', 'hiit', 'autre'],
  },
]

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

export function getMembershipKind(title: string): SportMembershipKind | null {
  const normalized = normalize(title)
  return MEMBERSHIP_KINDS.find((kind) => kind.keywords.test(normalized)) ?? null
}

export type SportMembership = {
  payment: RecurringPayment
  kind: SportMembershipKind
}

/** Charges fixes actives qui ressemblent à un abonnement sportif. */
export function findSportMemberships(payments: RecurringPayment[]): SportMembership[] {
  return payments
    .filter((payment) => payment.isActive && payment.type !== 'income' && payment.amount > 0)
    .flatMap((payment) => {
      const kind = getMembershipKind(payment.title)
      return kind ? [{ payment, kind }] : []
    })
}

/** Nombre de séances correspondant à l'abonnement. */
export function countMatchingSessions(
  sports: readonly string[],
  kind: SportMembershipKind,
): number {
  return sports.filter((sport) => (kind.sports as readonly string[]).includes(sport)).length
}

/** Coût par séance, ou `null` s'il n'y a encore aucune séance. */
export function getCostPerSession(monthlyAmount: number, sessions: number): number | null {
  if (sessions <= 0 || !Number.isFinite(monthlyAmount) || monthlyAmount <= 0) return null
  return Math.round((monthlyAmount / sessions) * 100) / 100
}

/** Premier jour du mois et aujourd'hui, au format AAAA-MM-JJ (heure locale). */
export function getMonthToDateRange(now: Date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0')
  const year = now.getFullYear()
  const month = pad(now.getMonth() + 1)
  return { from: `${year}-${month}-01`, to: `${year}-${month}-${pad(now.getDate())}` }
}
