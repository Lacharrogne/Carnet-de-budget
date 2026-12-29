import { describe, expect, it } from 'vitest'

import { MIPOPS, mipopFiles, mipopImage } from './mipops'

const drawings = import.meta.glob<string>('../../public/mipops/**/*.svg', { query: '?raw', import: 'default', eager: true })

describe('Mipops', () => {
  it('trouve chaque dessin, aux dimensions annoncées', () => {
    for (const image of MIPOPS.flatMap((mipop) => Object.values(mipop.poses))) {
      const drawing = drawings[`../../public/mipops/${image?.fichier}`] ?? ''
      const [, , width, height] = drawing.match(/viewBox="([^"]+)"/)?.[1].split(' ').map(Number) ?? []
      expect([width, height], image?.fichier).toEqual([image?.largeur, image?.hauteur])
    }
  })

  it('n’embarque que des Mipops de ce carnet, sans dessin inutile', () => {
    expect(MIPOPS.map((mipop) => mipop.nom)).toEqual(['Radis', 'Ticket'])
    expect(Object.keys(drawings).map((path) => path.replace('../../public', '')).sort()).toEqual(mipopFiles().sort())
  })

  it('refuse un nom ou une pose inconnus', () => {
    expect(() => mipopImage('miam')).toThrow()
    expect(() => mipopImage('radis', 'danse')).toThrow()
  })
})
