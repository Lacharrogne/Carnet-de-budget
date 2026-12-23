import { describe, expect, it } from 'vitest'
import { authErrorMessage } from './authErrors'

describe('messages de connexion', () => {
  it('traduit les refus courants', () => {
    expect(authErrorMessage('Invalid login credentials')).toBe('E-mail ou mot de passe incorrect.')
    expect(authErrorMessage('Email not confirmed')).toContain('indésirables')
    expect(authErrorMessage('Failed to fetch')).toContain('connexion')
  })

  it('laisse passer un message déjà en français', () => {
    expect(authErrorMessage('Photo trop lourde.')).toBe('Photo trop lourde.')
  })
})
