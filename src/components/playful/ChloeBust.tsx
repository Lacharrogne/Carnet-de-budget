import { useRef, useState, type PointerEvent, type MouseEvent } from 'react'

import { burst, isPlayfulActive } from '../../lib/playful'

type ChloeBustProps = {
  className?: string
  src?: string
  /** Emoji qui jaillissent quand on la survole ou la touche. */
  emojis?: string[]
}

/**
 * Buste de Chloé « vivant » : au survol (ou au toucher), elle sautille en se
 * dandinant et laisse échapper quelques cœurs. Purement décoratif.
 */
export default function ChloeBust({
  className = '',
  src = '/chloe-buste.svg',
  emojis = ['💖', '✨', '🌸'],
}: ChloeBustProps) {
  const [cheering, setCheering] = useState(false)
  const lastCheer = useRef(0)

  function cheer(event: PointerEvent<HTMLImageElement> | MouseEvent<HTMLImageElement>) {
    const now = Date.now()
    if (now - lastCheer.current < 900 || !isPlayfulActive()) return
    lastCheer.current = now
    const rect = event.currentTarget.getBoundingClientRect()
    burst(rect.left + rect.width / 2, rect.top + rect.height * 0.25, emojis, 7)
    setCheering(true)
    window.setTimeout(() => setCheering(false), 750)
  }

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      onPointerEnter={cheer}
      onClick={cheer}
      className={`chloe-kawaii select-none ${cheering ? 'is-cheering' : ''} ${className}`}
    />
  )
}
