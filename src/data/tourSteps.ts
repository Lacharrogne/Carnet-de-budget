import {
  CreditCard,
  Hand,
  PiggyBank,
  ReceiptText,
  Repeat2,
  type LucideIcon,
} from 'lucide-react'

export type TourStep = {
  /** Page vers laquelle la visite amène automatiquement à cette étape. */
  path: string
  icon: LucideIcon
  title: string
  description: string
}

/**
 * Visite guidée du nouvel utilisateur : les quatre pages utiles la première
 * semaine, et rien d'autre. Elle finit là où la personne doit agir.
 */
export const tourSteps: TourStep[] = [
  {
    path: '/',
    icon: Hand,
    title: 'Bienvenue dans votre Carnet de budget 👋',
    description:
      'Quatre pages suffisent pour commencer. Voici à quoi elles servent.',
  },
  {
    path: '/transactions',
    icon: ReceiptText,
    title: 'Noter vos mouvements',
    description:
      'Dépenses, revenus et virements s’ajoutent ici, et le solde du compte suit. Vous pouvez aussi importer le relevé de votre banque.',
  },
  {
    path: '/budgets',
    icon: PiggyBank,
    title: 'Fixer une limite par catégorie',
    description:
      'Courses, sorties, transport : vous choisissez un montant pour le mois et le carnet prévient quand vous en approchez.',
  },
  {
    path: '/abonnements',
    icon: Repeat2,
    title: 'Prévoir les charges fixes',
    description:
      'Loyer, abonnements, salaire : notez-les une fois. Ils comptent dans la prévision de fin de mois.',
  },
  {
    path: '/comptes',
    icon: CreditCard,
    title: 'À vous : créez votre premier compte',
    description:
      'Commencez par votre compte courant, avec son solde d’aujourd’hui. Objectifs, dettes et statistiques sont dans le menu, et cette visite aussi.',
  },
]
