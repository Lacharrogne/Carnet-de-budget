import { useEffect, useState } from 'react'

/**
 * Largeur réelle d'un conteneur, suivie au redimensionnement : les graphiques
 * SVG se dessinent à la taille de l'écran (texte lisible sur téléphone) au
 * lieu d'être rétrécis comme une image. `ref` est une ref-fonction : elle
 * suit aussi un conteneur qui n'apparaît qu'après coup (état vide → données).
 */
export function useElementWidth<T extends HTMLElement>(fallback = 720) {
  const [element, ref] = useState<T | null>(null)
  const [width, setWidth] = useState(fallback)

  useEffect(() => {
    if (!element) return
    const update = () => {
      const next = Math.round(element.getBoundingClientRect().width)
      if (next > 0) setWidth(next)
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  return { ref, width }
}
