import { describe, expect, it } from 'vitest'

import {
  crossedThreshold,
  makeBurstParticles,
  parseBurstEmojis,
  reachedMilestone,
} from './playful'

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

describe('crossedThreshold', () => {
  it('détecte le franchissement exact', () => {
    expect(crossedThreshold(80, 100, 100)).toBe(true)
    expect(crossedThreshold(80, 120, 100)).toBe(true)
  })

  it('ignore une cible déjà atteinte ou pas encore atteinte', () => {
    expect(crossedThreshold(100, 120, 100)).toBe(false)
    expect(crossedThreshold(10, 90, 100)).toBe(false)
  })

  it('ignore une cible nulle', () => {
    expect(crossedThreshold(0, 10, 0)).toBe(false)
  })
})

describe('reachedMilestone', () => {
  const steps = [1, 5, 10, 25]

  it('renvoie le palier franchi', () => {
    expect(reachedMilestone(0, 1, steps)).toBe(1)
    expect(reachedMilestone(9, 10, steps)).toBe(10)
  })

  it('renvoie le plus haut palier si plusieurs sont franchis', () => {
    expect(reachedMilestone(3, 12, steps)).toBe(10)
  })

  it('renvoie null sans franchissement', () => {
    expect(reachedMilestone(10, 11, steps)).toBeNull()
    expect(reachedMilestone(25, 25, steps)).toBeNull()
  })
})
