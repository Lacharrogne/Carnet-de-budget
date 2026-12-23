/**
 * Traduit les refus de connexion, que Supabase renvoie en anglais.
 * Un message inconnu est rendu tel quel : il peut déjà être en français.
 */
export function authErrorMessage(message: string): string {
  if (/invalid login/i.test(message)) {
    return 'E-mail ou mot de passe incorrect.'
  }
  if (/not confirmed/i.test(message)) {
    return 'Votre adresse n’est pas encore confirmée. Touchez le bouton de l’e-mail reçu à l’inscription (regardez aussi dans les indésirables).'
  }
  if (/already registered/i.test(message)) {
    return 'Un compte existe déjà avec cette adresse. Connectez-vous.'
  }
  if (/password should|weak/i.test(message)) {
    return 'Ce mot de passe est trop court ou trop simple. Il faut au moins 6 caractères.'
  }
  if (/rate limit|only request this after/i.test(message)) {
    return 'Trop de demandes. Patientez quelques minutes, puis réessayez.'
  }
  if (/failed to fetch|load failed|networkerror/i.test(message)) {
    return 'Pas de connexion. Vérifiez votre réseau, puis réessayez.'
  }
  return message
}
