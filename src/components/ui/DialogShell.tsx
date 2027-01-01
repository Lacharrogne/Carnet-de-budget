import type { ReactNode } from 'react'

import { useDialogA11y } from '../../hooks/useDialogA11y'

type DialogShellProps = {
  onClose: () => void
  /** Identifiant du titre affiché, lu à l'ouverture. Sans titre à l'écran : `label`. */
  titleId?: string
  label?: string
  /** Identifiant du texte à lire après le titre. */
  descriptionId?: string
  /** Voile : position et alignement. */
  className: string
  panelClassName: string
  /** Fond cliquable qui ferme la fenêtre ; absent, un clic à côté ne fait rien. */
  backdropClassName?: string
  children: ReactNode
}

/**
 * Socle de toutes les fenêtres : nom lu par les lecteurs d'écran, focus gardé
 * dedans puis rendu, Échap. L'élément à viser à l'ouverture porte
 * `data-dialog-focus` (le moins risqué) ; sinon, c'est le premier.
 * Identique dans les trois carnets.
 */
export default function DialogShell({
  onClose,
  titleId,
  label,
  descriptionId,
  className,
  panelClassName,
  backdropClassName,
  children,
}: DialogShellProps) {
  const panelRef = useDialogA11y<HTMLDivElement>(onClose)

  return (
    <div className={className}>
      {backdropClassName && (
        // Pour la souris seulement : au clavier, Échap et le bouton de la fenêtre suffisent.
        <div aria-hidden="true" onClick={onClose} className={`absolute inset-0 ${backdropClassName}`} />
      )}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-label={titleId ? undefined : label}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className={`outline-none ${panelClassName}`}
      >
        {children}
      </div>
    </div>
  )
}
