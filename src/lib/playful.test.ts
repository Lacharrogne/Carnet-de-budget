import { describe, expect, it } from 'vitest'

import { makeBurstParticles, parseBurstEmojis } from './playful'

describe('parseBurstEmojis', () => {
  it('accepte virgules et espaces', () => {
    expect(parseBurstEmojis('🍓,🧁 🍫')).toEqual(['🍓', '🧁', '🍫'])
  })

  it('renvoie une liste vide sans valeur', () => {
    expect(parseBurstEmojis(null)).toEqual([])
    expect(parseBurstEmojis('  ')).toEqual([])
  })

  it('limite à 8 emoji', () => {
    expect(parseBurstEmojis('a b c d e f g h i j')).toHaveLength(8)
  })
})

describe('makeBurstParticles', () => {
  const fixed = () => 0.5

  it('produit le nombre demandé en alternant les emoji', () => {
    const particles = makeBurstParticles(['🍓', '🧁'], 4, fixed)
    expect(particles.map((p) => p.emoji)).toEqual(['🍓', '🧁', '🍓', '🧁'])
  })

  it('plafonne à 30 particules', () => {
    expect(makeBurstParticles(['✨'], 500, fixed)).toHaveLength(30)
  })

  it('ne produit rien sans emoji ou sans quantité', () => {
    expect(makeBurstParticles([], 10, fixed)).toEqual([])
    expect(makeBurstParticles(['✨'], 0, fixed)).toEqual([])
  })

  it('reste dans un rayon raisonnable autour du clic', () => {
    for (const p of makeBurstParticles(['✨'], 20)) {
      expect(Math.hypot(p.dx, p.dy + 30)).toBeLessThanOrEqual(131)
      expect(p.scale).toBeGreaterThanOrEqual(0.8)
      expect(p.scale).toBeLessThanOrEqual(1.4)
    }
  })
})
