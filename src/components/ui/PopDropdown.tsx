import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'

type PopDropdownProps = {
  /** Bouton ou lien qui ouvre le menu. */
  trigger: (isOpen: boolean) => ReactNode
  children: ReactNode
  width?: string
  align?: 'center' | 'right'
}

/**
 * Menu déroulant de l'en-tête, identique dans les trois carnets. S'ouvre au
 * survol, au toucher et au clavier ; se ferme avec Échap, en sortant, ou après
 * un choix. L'apparence vient de pop.css (.pop-dropdown, .pop-menu).
 */
export default function PopDropdown({
  trigger,
  children,
  width = '21rem',
  align = 'center',
}: PopDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [isOpen])

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false)
  }

  // Un lien ou une action choisie referme le menu ; un bouton d'ouverture
  // (sans destination) le laisse ouvert.
  function closeAfterChoice(target: EventTarget, selector: string) {
    if ((target as HTMLElement).closest(selector)) setIsOpen(false)
  }

  return (
    <div
      ref={root}
      className="relative"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={handleBlur}
    >
      <div onClick={(event) => closeAfterChoice(event.target, 'a')}>
        {trigger(isOpen)}
      </div>

      <div
        className={`pop-dropdown ${isOpen ? 'is-open' : ''} ${
          align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'
        }`}
        style={{ width }}
        tabIndex={-1}
        onClick={(event) => closeAfterChoice(event.target, 'a, button')}
      >
        <div className="pop-menu">{children}</div>
      </div>
    </div>
  )
}

/** Petite flèche des menus : tourne quand le menu est ouvert. */
export function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pop-chevron"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}
