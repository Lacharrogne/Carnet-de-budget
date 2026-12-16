import { useSyncExternalStore } from 'react'

/**
 * « Animations ludiques » : petites surprises visuelles communes aux carnets
 * (Chloé qui sautille, explosions d'emoji au clic…).
 *
 * - Réglage local (activé par défaut), modifiable dans les réglages.
 * - Toujours coupé si le système demande de réduire les animations.
 * - Aucun son, aucune dépendance : de simples éléments DOM animés via la
 *   Web Animations API, retirés dès la fin de l'animation.
 */

export type PlayfulSetting = 'on' | 'off'

export const PLAYFUL_STORAGE_KEY = 'lescarnets-playful'
const CHANGE_EVENT = 'lescarnets-playful-change'

export function readPlayfulSetting(): PlayfulSetting {
  try {
    return localStorage.getItem(PLAYFUL_STORAGE_KEY) === 'off' ? 'off' : 'on'
  } catch {
    return 'on'
  }
}

function applyToDocument(setting: PlayfulSetting) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.playful = setting
}

export function writePlayfulSetting(setting: PlayfulSetting) {
  try {
    localStorage.setItem(PLAYFUL_STORAGE_KEY, setting)
  } catch {
    // Stockage indisponible (navigation privée) : le choix vaut pour la session.
  }
  applyToDocument(setting)
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Vrai quand les animations ludiques doivent vraiment se jouer. */
export function isPlayfulActive(): boolean {
  return readPlayfulSetting() === 'on' && !prefersReducedMotion()
}

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

export function usePlayfulSetting(): [PlayfulSetting, (setting: PlayfulSetting) => void] {
  const setting = useSyncExternalStore(subscribe, readPlayfulSetting, () => 'on' as const)
  return [setting, writePlayfulSetting]
}

// ---------------------------------------------------------------------------
// Calculs purs (testés)
// ---------------------------------------------------------------------------

export type BurstParticle = {
  emoji: string
  dx: number
  dy: number
  rotate: number
  scale: number
  delay: number
}

/** Lit un attribut `data-burst="🍓,🧁 🍫"` : virgules ou espaces, 8 emoji max. */
export function parseBurstEmojis(value: string | null | undefined): string[] {
  return (value ?? '')
    .split(/[,\s]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 8)
}

/**
 * Répartit les particules en couronne autour du point de clic, avec un léger
 * biais vers le haut (effet « jaillissement »).
 */
export function makeBurstParticles(
  emojis: string[],
  count: number,
  random: () => number = Math.random,
): BurstParticle[] {
  if (emojis.length === 0 || count <= 0) return []
  const total = Math.min(Math.round(count), 30)

  return Array.from({ length: total }, (_, index) => {
    const angle = (index / total) * Math.PI * 2 + random() * 0.6
    const distance = 60 + random() * 70
    return {
      emoji: emojis[index % emojis.length],
      dx: Math.round(Math.cos(angle) * distance),
      dy: Math.round(Math.sin(angle) * distance - 30),
      rotate: Math.round((random() - 0.5) * 120),
      scale: Number((0.8 + random() * 0.6).toFixed(2)),
      delay: Math.round(random() * 60),
    }
  })
}

// ---------------------------------------------------------------------------
// Effets (DOM)
// ---------------------------------------------------------------------------

/** Fait jaillir des emoji depuis un point de l'écran (coordonnées viewport). */
export function burst(x: number, y: number, emojis: string[], count = 12) {
  if (typeof document === 'undefined' || !isPlayfulActive()) return
  const particles = makeBurstParticles(emojis, count)
  if (particles.length === 0) return

  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText =
    'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:9999'

  for (const particle of particles) {
    const span = document.createElement('span')
    span.textContent = particle.emoji
    span.style.cssText = `position:absolute;left:${x}px;top:${y}px;font-size:22px;line-height:1;will-change:transform,opacity`
    if (typeof span.animate === 'function') {
      const start = 'translate(-50%, -50%)'
      const at = (dx: number, dy: number) =>
        `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`
      span.animate(
        [
          { transform: `${start} scale(0.3)`, opacity: 1 },
          {
            transform: `${at(particle.dx, particle.dy)} scale(${particle.scale}) rotate(${particle.rotate}deg)`,
            opacity: 1,
            offset: 0.65,
          },
          {
            transform: `${at(particle.dx, particle.dy + 45)} scale(${particle.scale * 0.9}) rotate(${particle.rotate}deg)`,
            opacity: 0,
          },
        ],
        {
          duration: 850,
          delay: particle.delay,
          easing: 'cubic-bezier(.2,.8,.3,1)',
          fill: 'forwards',
        },
      )
    }
    layer.appendChild(span)
  }

  document.body.appendChild(layer)
  window.setTimeout(() => layer.remove(), 1100)
}

/** Explosion centrée sur un élément (bouton, carte…). */
export function burstFrom(element: Element, emojis: string[], count = 12) {
  const rect = element.getBoundingClientRect()
  burst(rect.left + rect.width / 2, rect.top + rect.height / 2, emojis, count)
}

/** Explosion au centre de l'écran (après un enregistrement réussi, par ex.). */
export function burstAtCenter(emojis: string[], count = 16) {
  if (typeof window === 'undefined') return
  burst(window.innerWidth / 2, window.innerHeight * 0.45, emojis, count)
}

let delegationInstalled = false

/**
 * Active les explosions déclaratives : tout élément portant
 * `data-burst="🍓,🧁"` (et éventuellement `data-burst-count="16"`) fait
 * jaillir ses emoji au clic. À appeler une fois au démarrage.
 */
export function installPlayful() {
  if (typeof document === 'undefined') return
  applyToDocument(readPlayfulSetting())
  if (delegationInstalled) return
  delegationInstalled = true

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element | null
      const element = target?.closest?.('[data-burst]')
      if (!element) return
      const emojis = parseBurstEmojis(element.getAttribute('data-burst'))
      const count = Number(element.getAttribute('data-burst-count')) || 12
      // Clic clavier (Entrée) : pas de coordonnées, on part du centre.
      if (event.clientX === 0 && event.clientY === 0) {
        burstFrom(element, emojis, count)
      } else {
        burst(event.clientX, event.clientY, emojis, count)
      }
    },
    { passive: true },
  )
}

// ---------------------------------------------------------------------------
// Célébrations : Chloé fête les vraies réussites
// ---------------------------------------------------------------------------

export type Celebration = {
  /** Titre court, affiché en gros (« Objectif atteint ! »). */
  title: string
  /** Détail facultatif (« Vacances au soleil est complet. »). */
  message?: string
  /** Emoji qui jaillissent autour de Chloé. */
  emojis?: string[]
}

const CELEBRATE_EVENT = 'lescarnets-celebrate'

/**
 * Demande à Chloé de fêter une réussite (affichée par `CelebrationHost`).
 * Rien ne s'affiche si l'utilisateur a coupé les animations ludiques.
 */
export function celebrate(celebration: Celebration) {
  if (typeof window === 'undefined' || readPlayfulSetting() === 'off') return
  window.dispatchEvent(
    new CustomEvent<Celebration>(CELEBRATE_EVENT, { detail: celebration }),
  )
}

export function onCelebrate(callback: (celebration: Celebration) => void) {
  const listener = (event: Event) =>
    callback((event as CustomEvent<Celebration>).detail)
  window.addEventListener(CELEBRATE_EVENT, listener)
  return () => window.removeEventListener(CELEBRATE_EVENT, listener)
}

/** Vrai quand une valeur franchit la cible à l'instant (avant < cible <= après). */
export function crossedThreshold(before: number, after: number, target: number) {
  return target > 0 && before < target && after >= target
}

/** Plus grand palier franchi entre `before` (exclu) et `after` (inclus), sinon null. */
export function reachedMilestone(
  before: number,
  after: number,
  milestones: number[],
): number | null {
  const reached = milestones.filter((step) => step > before && step <= after)
  return reached.length > 0 ? Math.max(...reached) : null
}
