/**
 * Lien d'invitation « Budget à deux » capturé AU CHARGEMENT de la page.
 *
 * La personne invitée n'est pas forcément connectée quand elle ouvre le lien :
 * l'écran de connexion s'affiche alors à la place de l'application et le chemin
 * `/rejoindre/<code>` serait perdu. On lit donc le code dès le chargement du
 * module (importé tôt dans main.tsx), on le met de côté, et l'invitation est
 * acceptée dès que la session est ouverte (BudgetSpaceProvider).
 */
import { isInviteCode, parseInvitePath } from './budgetSharing'

const STORAGE_KEY = 'budget-pending-invite'

function capture() {
  try {
    const code = parseInvitePath(window.location.pathname)
    if (!code) return
    window.localStorage.setItem(STORAGE_KEY, code)
    // On nettoie l'adresse : un rechargement ne rejouera pas l'invitation.
    window.history.replaceState(window.history.state, '', '/')
  } catch {
    // Stockage indisponible (navigation privée) : on ne bloque rien.
  }
}

if (typeof window !== 'undefined') {
  capture()
}

export function readPendingInvite(): string | null {
  try {
    const code = window.localStorage.getItem(STORAGE_KEY)
    return isInviteCode(code) ? code : null
  } catch {
    return null
  }
}

export function clearPendingInvite() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // rien à faire
  }
}
