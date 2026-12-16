import { useEffect, useRef, useState } from 'react'

import ChloeBust from './ChloeBust'

type ChloePeekProps = {
  /** Positionnement du cadre (absolu) au-dessus de l'élément parent. */
  className?: string
  /** Petites phrases : l'une d'elles est tirée au hasard. */
  messages?: string[]
  emojis?: string[]
}

/**
 * Chloé surgit de derrière un bloc (pied de page, carte…) quand on arrive
 * dessus en faisant défiler la page. Le cadre coupe le bas du buste, ce qui
 * donne l'impression qu'elle se cache derrière.
 */
export default function ChloePeek({
  className = '',
  messages = [],
  emojis,
}: ChloePeekProps) {
  const ref = useRef<HTMLDivElement>(null)
  // Sans IntersectionObserver (très vieux navigateurs) : visible d'emblée.
  const [shown, setShown] = useState(
    () => typeof IntersectionObserver === 'undefined',
  )
  const [message] = useState(
    () => messages[Math.floor(Math.random() * messages.length)] ?? '',
  )

  useEffect(() => {
    const element = ref.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShown(true)
          observer.disconnect()
        }
      },
      { threshold: 0.5 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`chloe-peek pointer-events-none absolute flex items-end gap-2 print:hidden ${shown ? 'is-shown' : ''} ${className}`}
    >
      {message && <span className="chloe-peek-bubble">{message}</span>}
      <span className="chloe-peek-frame">
        <ChloeBust className="chloe-peek-bust pointer-events-auto" emojis={emojis} />
      </span>
    </div>
  )
}
