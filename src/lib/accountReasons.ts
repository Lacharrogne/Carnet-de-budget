/** Pourquoi une page demande un compte. Une page de plus dans `App.tsx` : l'ajouter ici. */
const REASONS: Record<string, string> = {
  '/comptes': 'Créez votre carnet pour suivre tous vos comptes',
  '/transactions': 'Créez votre carnet pour noter vos dépenses et vos revenus',
  '/budgets': 'Créez votre carnet pour fixer un budget par catégorie',
  '/abonnements': 'Créez votre carnet pour suivre vos charges fixes et vos abonnements',
  '/recurrents': 'Créez votre carnet pour suivre vos charges fixes et vos abonnements',
  '/dettes': 'Créez votre carnet pour suivre vos remboursements',
  '/patrimoine': 'Créez votre carnet pour calculer votre patrimoine',
  '/investissements': 'Créez votre carnet pour suivre vos placements',
  '/objectifs': 'Créez votre carnet pour mettre de l’argent de côté',
  '/calendrier': 'Créez votre carnet pour voir vos paiements jour par jour',
  '/statistiques': 'Créez votre carnet pour comprendre où passe votre argent',
  '/stats': 'Créez votre carnet pour comprendre où passe votre argent',
  '/analyse': 'Créez votre carnet pour comprendre où passe votre argent',
  '/reglages': 'Créez votre carnet pour régler son affichage et ses rappels',
  '/avis': 'Créez votre carnet pour nous donner votre avis',
  '/gerer': 'Créez votre carnet pour gérer vos comptes et vos budgets',
}

/** `null` : l'accueil, l'inscription ou une adresse inconnue, sans rien de réservé à expliquer. */
export const accountReason = (pathname: string): string | null =>
  REASONS[pathname.replace(/\/+$/, '')] ?? null
