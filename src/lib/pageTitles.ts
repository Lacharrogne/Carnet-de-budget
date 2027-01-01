import type { PageTitle } from './pageTitle'

export const SITE_NAME = 'Carnet de budget'

/** Une page de plus dans `App.tsx` : l'ajouter ici (test). Jamais de montant ni de donnée personnelle. */
export const PAGE_TITLES: Record<string, PageTitle> = {
  '/': 'Accueil',
  '/comptes': 'Comptes',
  '/transactions': 'Transactions',
  '/budgets': 'Budgets',
  '/abonnements': 'Abonnements',
  '/recurrents': 'Abonnements',
  // Une dette n'a pas de page : son nom s'affiche quand on l'ouvre pour la modifier ou la rembourser.
  '/dettes': ['Dettes', '{nom}'],
  '/patrimoine': 'Patrimoine',
  '/investissements': 'Investissements',
  '/objectifs': 'Objectifs',
  '/calendrier': 'Calendrier',
  '/statistiques': 'Statistiques',
  '/stats': 'Statistiques',
  '/reglages': 'Réglages',
  '/avis': 'Votre avis',
  '/gerer': 'Gérer',
  '/analyse': 'Analyse',
  '/auth': ['Connexion', '{nom}'],
  '/rejoindre/:code': 'Rejoindre un budget à deux',
}
