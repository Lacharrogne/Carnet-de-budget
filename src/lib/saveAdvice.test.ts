import { expect, it } from 'vitest'
import { saveAdvice } from './saveAdvice'

it('n’accuse la connexion que si c’est elle', () => {
  expect(saveAdvice(new TypeError('Failed to fetch'))).toMatch(/connexion/)
  expect(saveAdvice({ code: '22P02', message: 'invalid input syntax' })).toMatch(/valeurs/)
  expect(saveAdvice({ code: 'PGRST301', message: 'JWT expired' })).toMatch(/session/)
  expect(saveAdvice(undefined)).toBe('Réessayez dans un instant.')
})
