import { expect, it } from 'vitest'

import app from '../App.tsx?raw'
import { accountReason } from './accountReasons'

it('chaque page réservée dit pourquoi elle demande un compte', () => {
  const pages = [...app.matchAll(/path="([^"]+)"/g)].map(([, path]) => path)
  const open = ['/', '/auth', '/rejoindre/:code', '*']
  expect(pages.filter((path) => accountReason(path) === null)).toEqual(open)
  expect(accountReason('/objectifs/')).toMatch(/argent de côté/)
})

it('une adresse inconnue n’invente pas de raison', () => {
  expect(accountReason('/nimporte')).toBeNull()
})
