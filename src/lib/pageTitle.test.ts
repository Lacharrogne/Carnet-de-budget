import { describe, expect, it } from 'vitest'

import app from '../App.tsx?raw'
import { safeName, titleFor } from './pageTitle'
import { PAGE_TITLES, SITE_NAME } from './pageTitles'

const pages = [...app.matchAll(/path="([^"]+)"/g)].map((match) => match[1]).filter((path) => path !== '*')

describe('titre des pages', () => {
  it('chaque page du carnet a le sien', () => {
    expect(pages.length).toBeGreaterThan(10)
    expect(pages.filter((path) => !(path in PAGE_TITLES))).toEqual([])
  })

  it('a toujours la même forme, et ne montre ni identifiant ni barre finale', () => {
    for (const path of pages) {
      expect(titleFor(path.replace(/:\w+/g, 'a1b2c3'))).toMatch(new RegExp(`^[^·{}]+ · ${SITE_NAME}$`))
      expect(titleFor(path.replace(/:\w+/g, 'a1b2c3'))).not.toContain('a1b2c3')
    }
    expect(titleFor('/avis/')).toBe(titleFor('/avis'))
    expect(titleFor('/nulle/part')).toBe(`Page introuvable · ${SITE_NAME}`)
  })

  it('prend le nom donné par la page, seulement là où il est prévu', () => {
    const [named] = Object.entries(PAGE_TITLES).find(([, title]) => Array.isArray(title) && title[1] === '{nom}')!
    expect(titleFor(named, 'Tarte $& noix')).toBe(`Tarte $& noix · ${SITE_NAME}`)
    expect(titleFor(named, '  ')).toBe(titleFor(named))
    expect(titleFor('/avis', 'Autre chose')).toBe(titleFor('/avis'))
  })

  it('écarte un nom qui contient un montant ou des coordonnées', () => {
    for (const name of ['Prêt 12 000 €', 'Prêt 12\u202f000\u00a0€', 'Dû 500 euros', '3k€ voiture', '$40', 'Prêt 90 EUR', 'lea@exemple.fr', 'Appeler 06 12 34 56 78']) {
      expect(safeName(name), name).toBeNull()
    }
    for (const name of ['Prêt voiture', 'Europe à vélo', '5 km facile', 'Gâteau 4 quarts', '10 x 400 m']) expect(safeName(name)).toBe(name)
    expect(safeName('a'.repeat(200))).toHaveLength(70)
  })
})
