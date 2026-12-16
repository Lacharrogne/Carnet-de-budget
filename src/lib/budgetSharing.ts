/**
 * Budget à deux : logique pure du partage d'un carnet.
 *
 * Un « espace » de budget appartient à un propriétaire (son identifiant est la
 * colonne `user_id` de toutes les tables). Le propriétaire invite quelqu'un par
 * un lien ; une fois accepté, l'invité lit et écrit dans le carnet du
 * propriétaire avec son propre compte. Les droits sont vérifiés en base (RLS,
 * migration 0022) : ces fonctions ne font que choisir quel carnet afficher.
 */

export type BudgetShare = {
  ownerId: string
  memberId: string
  ownerEmail: string | null
  memberEmail: string | null
  createdAt: string
}

/** Un code d'invitation : 32 caractères hexadécimaux (généré en base). */
const INVITE_CODE_PATTERN = /^[0-9a-f]{32}$/

export const INVITE_PATH_PREFIX = '/rejoindre/'

export function isInviteCode(value: string | null | undefined): boolean {
  return typeof value === 'string' && INVITE_CODE_PATTERN.test(value)
}

/** Lit le code d'un lien `/rejoindre/<code>` ; `null` pour tout autre chemin. */
export function parseInvitePath(pathname: string): string | null {
  if (!pathname.startsWith(INVITE_PATH_PREFIX)) return null
  const code = pathname
    .slice(INVITE_PATH_PREFIX.length)
    .replace(/\/+$/, '')
    .toLowerCase()
  return isInviteCode(code) ? code : null
}

export function buildInviteUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}${INVITE_PATH_PREFIX}${code}`
}

/**
 * Carnet à ouvrir : celui mémorisé s'il est toujours partagé avec cet
 * utilisateur, sinon le sien. Un partage retiré entre-temps ramène donc
 * toujours au carnet personnel, jamais sur un écran vide.
 */
export function resolveActiveOwner(
  userId: string,
  storedOwnerId: string | null,
  shares: BudgetShare[],
): string {
  if (!storedOwnerId || storedOwnerId === userId) return userId
  const stillShared = shares.some(
    (share) => share.ownerId === storedOwnerId && share.memberId === userId,
  )
  return stillShared ? storedOwnerId : userId
}

/** Sépare « les personnes qui partagent mon carnet » et « les carnets rejoints ». */
export function splitShares(userId: string, shares: BudgetShare[]) {
  return {
    members: shares.filter((share) => share.ownerId === userId),
    joined: shares.filter((share) => share.memberId === userId),
  }
}

/** Libellé lisible d'une personne : la partie avant l'arobase de son e-mail. */
export function displayName(email: string | null | undefined): string {
  if (!email) return 'Un membre'
  const local = email.split('@')[0]?.trim()
  return local || email
}

/** Traduit une erreur de la base en message pour l'utilisateur. */
export function inviteErrorMessage(raw: string): string {
  const text = raw.toLowerCase()
  if (text.includes('propre invitation')) {
    return 'Ce lien vient de votre propre compte : envoyez-le à la personne avec qui vous voulez partager votre budget.'
  }
  if (text.includes('invalide') || text.includes('expir')) {
    return 'Ce lien d’invitation n’est plus valable (déjà utilisé ou expiré). Demandez-en un nouveau.'
  }
  if (text.includes('personnes')) {
    return 'Ce carnet est déjà partagé avec le nombre maximal de personnes.'
  }
  if (text.includes('trop d')) {
    return 'Trop d’invitations en attente : patientez ou retirez-en une.'
  }
  if (
    text.includes('function') ||
    text.includes('does not exist') ||
    text.includes('schema cache')
  ) {
    return 'Le partage n’est pas encore disponible. Réessayez un peu plus tard.'
  }
  return 'Impossible de traiter l’invitation pour le moment. Réessayez dans un instant.'
}
