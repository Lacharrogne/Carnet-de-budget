import { useCallback, useEffect, useRef, useState } from 'react'

import { burst, onCelebrate, type Celebration } from '../../lib/playful'

const DISPLAY_MS = 4200

/**
 * Affiche les célébrations demandées via `celebrate()` : Chloé surgit en bas
 * de l'écran avec une bulle, et des emoji jaillissent autour d'elle. Une
 * célébration à la fois (les suivantes attendent leur tour). Se ferme seule,
 * au clic ou avec Échap. À monter une seule fois dans l'app.
 */
export default function CelebrationHost() {
  const [queue, setQueue] = useState<Celebration[]>([])
  const current = queue[0] ?? null
  const chloeRef = useRef<HTMLImageElement>(null)

  const dismiss = useCallback(() => {
    setQueue((items) => items.slice(1))
  }, [])

  useEffect(
    () => onCelebrate((celebration) => setQueue((items) => [...items, celebration])),
    [],
  )

  useEffect(() => {
    if (!current) return
    const burstTimer = window.setTimeout(() => {
      const rect = chloeRef.current?.getBoundingClientRect()
      if (rect) {
        burst(
          rect.left + rect.width / 2,
          rect.top + rect.height * 0.3,
          current.emojis ?? ['🎉', '✨', '💖'],
          22,
        )
      }
    }, 380)
    const closeTimer = window.setTimeout(dismiss, DISPLAY_MS)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(burstTimer)
      window.clearTimeout(closeTimer)
      window.removeEventListener('keydown', onKey)
    }
  }, [current, dismiss])

  if (!current) return null

  return (
    <div className="celebration-layer print:hidden">
      <button
        type="button"
        onClick={dismiss}
        className="celebration-card"
        aria-label={`${current.title} : fermer`}
      >
        <span role="status" aria-live="polite" className="celebration-bubble">
          <span className="celebration-title">{current.title}</span>
          {current.message && (
            <span className="celebration-message">{current.message}</span>
          )}
        </span>
        <img
          ref={chloeRef}
          src="/chloe-buste.svg"
          alt=""
          aria-hidden="true"
          draggable={false}
          className="celebration-chloe"
        />
      </button>
    </div>
  )
}
