import { expect, it } from 'vitest'

import app from '../App.tsx?raw'
import vercel from '../../vercel.json?raw'

/**
 * `vercel.json` cite chaque page : toute autre adresse reçoit `public/404.html`
 * et un vrai code 404. Une page oubliée s'ouvrirait depuis le menu, mais plus
 * après un rechargement ni depuis un lien.
 */
/** Adresses lues sans passer par une page de `App.tsx`. */
const OTHERS: string[] = []

const rewrites = (JSON.parse(vercel) as { rewrites: { source: string; destination: string }[] }).rewrites
const served = rewrites.filter((rule) => rule.destination === '/index.html').map((rule) => rule.source)
const pages = [...app.matchAll(/path="([^"]+)"/g)].map((match) => match[1]).filter((path) => path !== '/' && path !== '*')

it('sert toutes les pages du carnet, et rien d’autre', () => {
  expect(pages.length).toBeGreaterThan(10)
  expect([...served].sort()).toEqual([...new Set([...pages, ...OTHERS])].sort())
})
