/**
 * Conditions d'utilisation et politique de confidentialité acceptées en créant
 * un compte. Fichier identique dans les 4 dépôts.
 *
 * `TERMS_VERSION` : date du dernier changement de ces deux pages (`src/legal.ts`
 * de vitrine-carnet, dont un test vérifie qu'elle suit). Elle part avec
 * l'inscription ; la base note la date et refuse un compte sans elle (migration 0039).
 */
export const TERMS_VERSION = '2027-01-01'
export const TERMS_URL = 'https://lescarnets.app/#cgu'
export const PRIVACY_URL = 'https://lescarnets.app/#confidentialite'

export const TERMS_NEEDED =
  'Acceptez les conditions d’utilisation et la politique de confidentialité pour créer votre compte.'

/** À joindre à toute création de compte (`options.data` de `signUp`). */
export const acceptedTerms = () => ({ terms_version: TERMS_VERSION })
