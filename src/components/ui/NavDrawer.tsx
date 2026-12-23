import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type NavDrawerProps = {
  onClose: () => void
  /** Logo et nom du carnet, en haut du tiroir. */
  brand: ReactNode
  children: ReactNode
}

/** Tiroir du menu sur mobile, identique dans les trois carnets. */
export default function NavDrawer({ onClose, brand, children }: NavDrawerProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[90] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <button
        type="button"
        aria-label="Fermer le menu"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#22183a]/50"
      />

      <div className="pop-drawer">
        <div className="flex items-center justify-between gap-3">
          {brand}
          <button type="button" onClick={onClose} aria-label="Fermer le menu" className="pop-icon-button">
            <MenuIcon isOpen />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** Icône du bouton de menu : trois barres, ou une croix quand c'est ouvert. */
export function MenuIcon({ isOpen = false }: { isOpen?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d={isOpen ? 'M6 6l12 12M18 6 6 18' : 'M4 7h16M4 12h16M4 17h16'} />
    </svg>
  )
}

/** Les quatre carrés du bouton « Les Carnets ». */
export function SuiteIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.6" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6" />
    </svg>
  )
}

export function PlusIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}
