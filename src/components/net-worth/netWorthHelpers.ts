import type { Account } from '../../types/budget'

export function getAccountTypeLabel(type: Account['type']) {
  if (type === 'current') {
    return 'Compte courant'
  }

  if (type === 'savings') {
    return 'Épargne'
  }

  if (type === 'cash') {
    return 'Espèces'
  }

  return 'Compte investissement'
}
