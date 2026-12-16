import { describe, expect, it } from 'vitest'

import {
  buildInviteUrl,
  displayName,
  inviteErrorMessage,
  parseInvitePath,
  resolveActiveOwner,
  splitShares,
  type BudgetShare,
} from './budgetSharing'

const CODE = '0123456789abcdef0123456789abcdef'

const share = (ownerId: string, memberId: string): BudgetShare => ({
  ownerId,
  memberId,
  ownerEmail: `${ownerId}@exemple.fr`,
  memberEmail: `${memberId}@exemple.fr`,
  createdAt: '2026-12-16T10:00:00Z',
})

describe('parseInvitePath', () => {
  it('lit un code valide, même avec une barre finale ou des majuscules', () => {
    expect(parseInvitePath(`/rejoindre/${CODE}`)).toBe(CODE)
    expect(parseInvitePath(`/rejoindre/${CODE}/`)).toBe(CODE)
    expect(parseInvitePath(`/rejoindre/${CODE.toUpperCase()}`)).toBe(CODE)
  })

  it('ignore les autres chemins et les codes mal formés', () => {
    expect(parseInvitePath('/')).toBeNull()
    expect(parseInvitePath('/rejoindre/')).toBeNull()
    expect(parseInvitePath('/rejoindre/abc')).toBeNull()
    expect(parseInvitePath(`/rejoindre/${CODE}zz`)).toBeNull()
    expect(parseInvitePath(`/transactions/${CODE}`)).toBeNull()
  })
})

describe('buildInviteUrl', () => {
  it('assemble le lien sans double barre', () => {
    expect(buildInviteUrl('https://budget.lescarnets.app/', CODE)).toBe(
      `https://budget.lescarnets.app/rejoindre/${CODE}`,
    )
  })
})

describe('resolveActiveOwner', () => {
  const shares = [share('alice', 'bob'), share('bob', 'carla')]

  it('ouvre le carnet personnel par défaut', () => {
    expect(resolveActiveOwner('bob', null, shares)).toBe('bob')
    expect(resolveActiveOwner('bob', 'bob', shares)).toBe('bob')
  })

  it('rouvre un carnet partagé encore valable', () => {
    expect(resolveActiveOwner('bob', 'alice', shares)).toBe('alice')
  })

  it('revient au carnet personnel si le partage a été retiré', () => {
    expect(resolveActiveOwner('bob', 'dan', shares)).toBe('bob')
    // Bob partage son carnet avec Carla : ça ne donne pas à Bob celui de Carla.
    expect(resolveActiveOwner('bob', 'carla', shares)).toBe('bob')
  })
})

describe('splitShares', () => {
  it('distingue mes invités des carnets que j’ai rejoints', () => {
    const shares = [share('alice', 'bob'), share('bob', 'carla')]
    const { members, joined } = splitShares('bob', shares)
    expect(members.map((s) => s.memberId)).toEqual(['carla'])
    expect(joined.map((s) => s.ownerId)).toEqual(['alice'])
  })
})

describe('displayName', () => {
  it('garde la partie avant l’arobase', () => {
    expect(displayName('camille.durand@exemple.fr')).toBe('camille.durand')
    expect(displayName(null)).toBe('Un membre')
  })
})

describe('inviteErrorMessage', () => {
  it('traduit les erreurs connues de la base', () => {
    expect(inviteErrorMessage('Invitation invalide ou expirée.')).toMatch(
      /plus valable/,
    )
    expect(inviteErrorMessage("C'est votre propre invitation.")).toMatch(
      /votre propre compte/,
    )
    expect(
      inviteErrorMessage('Ce budget est déjà partagé avec 4 personnes.'),
    ).toMatch(/nombre maximal/)
    expect(
      inviteErrorMessage(
        'Could not find the function public.accept_budget_invite in the schema cache',
      ),
    ).toMatch(/pas encore disponible/)
  })
})
