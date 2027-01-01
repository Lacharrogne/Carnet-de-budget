import { useCallback, useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = 'a[href],button,textarea,input,select,summary,[tabindex]'
/** Temps laissé à un bouton pour disparaître après la fermeture (suppression envoyée à la base). */
const WATCH_MS = 10_000

/** Fenêtres ouvertes, la dernière au-dessus : elle seule répond au clavier. */
const openPanels: HTMLElement[] = []
let pageOverflow = ''
let stopWatching = () => {}

/** Safari ne met pas le focus sur un bouton cliqué : on retient le dernier, pour savoir où revenir. */
let lastClicked: { element: HTMLElement; at: number } | null = null
document.addEventListener(
  'click',
  (event) => {
    const element = event.target instanceof Element ? event.target.closest<HTMLElement>('button, a[href]') : null
    lastClicked = element && { element, at: Date.now() }
  },
  true,
)

function findOpener() {
  if (!isNothingFocused()) return document.activeElement as HTMLElement
  return lastClicked && Date.now() - lastClicked.at < 1000 ? lastClicked.element : null
}

const isShown = (element: HTMLElement) => element.getClientRects().length > 0
const canFocus = (element: HTMLElement) =>
  element.isConnected && element.tabIndex >= 0 && !element.matches(':disabled') && isShown(element)
const focusablesIn = (panel: HTMLElement) =>
  Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(canFocus)
const isNothingFocused = () => !document.activeElement || document.activeElement === document.body

function focusIn(panel: HTMLElement) {
  const items = focusablesIn(panel)
  const target = items.find((item) => item.hasAttribute('data-dialog-focus')) ?? items[0] ?? panel
  target.focus()
}

function focusTitle() {
  const title = Array.from(document.querySelectorAll<HTMLElement>('h1')).find(isShown)
  // Page suivante pas encore affichée : on réessaie à son arrivée.
  if (!title) return
  if (!title.hasAttribute('tabindex')) title.tabIndex = -1
  // Sans défiler : après une suppression, la personne reste là où elle était dans la liste.
  title.focus({ preventScroll: true })
}

/** Bouton d'origine, sinon le titre. Une suppression n'enlève souvent le bouton qu'un instant après. */
function giveFocusBack(opener: HTMLElement | null) {
  const give = () => {
    if (opener && canFocus(opener)) opener.focus({ preventScroll: true })
    else if (openPanels.length > 0) focusIn(openPanels[openPanels.length - 1])
    // Bouton grisé le temps d'un envoi : on l'attend.
    else if (!(opener?.isConnected && isShown(opener) && opener.matches(':disabled'))) focusTitle()
  }
  give()

  const observer = new MutationObserver(() => {
    if (isNothingFocused()) give()
  })
  const stop = () => {
    observer.disconnect()
    window.clearTimeout(timer)
    document.removeEventListener('keydown', stop, true)
    document.removeEventListener('pointerdown', stop, true)
  }
  const timer = window.setTimeout(stop, WATCH_MS)
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] })
  // La personne a repris la main : ne plus rien déplacer.
  document.addEventListener('keydown', stop, true)
  document.addEventListener('pointerdown', stop, true)
  stopWatching = stop
}

/**
 * Clavier et lecteurs d'écran pour une fenêtre. Identique dans les trois carnets.
 *
 * Renvoie une *ref de rappel* à attacher au panneau. Tant qu'il est affiché :
 * - le focus va sur l'élément marqué `data-dialog-focus`, sinon sur le premier bouton ;
 * - Tab et Maj+Tab restent dans la fenêtre, Échap la ferme ;
 * - la page derrière ne défile plus.
 * À la fermeture, le focus revient sur le bouton d'origine, ou sur le titre de la
 * page si ce bouton a disparu.
 */
export function useDialogA11y<T extends HTMLElement>(onClose: () => void) {
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  return useCallback((panel: T | null) => {
    if (!panel) return

    stopWatching()
    const opener = findOpener()
    if (openPanels.length === 0) {
      pageOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    openPanels.push(panel)
    focusIn(panel)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openPanels[openPanels.length - 1] !== panel) return

      if (event.key === 'Escape') {
        // Déjà pris par un champ ou un petit panneau de la fenêtre, qui se ferme seul.
        if (event.defaultPrevented) return
        event.preventDefault()
        // Immédiat : la fenêtre du dessous, elle aussi à l'écoute, ne doit pas se fermer.
        event.stopImmediatePropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return

      const items = focusablesIn(panel)
      if (items.length === 0) {
        event.preventDefault()
        return
      }
      const last = items[items.length - 1]
      const active = document.activeElement
      const isOutside = !panel.contains(active)
      if (event.shiftKey && (isOutside || active === items[0] || active === panel)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (isOutside || active === last)) {
        event.preventDefault()
        items[0].focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      const wasOnTop = openPanels[openPanels.length - 1] === panel
      openPanels.splice(openPanels.indexOf(panel), 1)
      if (openPanels.length === 0) document.body.style.overflow = pageOverflow
      if (wasOnTop) giveFocusBack(opener)
    }
  }, [])
}
