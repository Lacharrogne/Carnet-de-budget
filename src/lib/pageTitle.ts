import { useEffect } from 'react'

import { PAGE_TITLES, SITE_NAME } from './pageTitles'

/**
 * Titre de l'onglet : « Nom de la page · Carnet de … ». Identique dans les 3 carnets.
 * Un seul endroit l'écrit, à chaque changement d'adresse : une page ne touche
 * jamais `document.title`, elle donne au besoin le nom de ce qu'elle montre.
 */

/** Titre d'une adresse, ou `[titre, titre avec « {nom} »]` quand la page montre un élément nommé. */
export type PageTitle = string | [generic: string, named: string]

const AMOUNT = /\d\s?k?(€|\$|£|eur(os?)?(?!\p{L}))|[€$£]\s?\d/iu
const CONTACT = /\S@\S|(\d[\s.-]?){9}/

/** Le titre se voit par-dessus l'épaule et reste dans l'historique : ni montant, ni adresse, ni téléphone. */
export function safeName(name: string | null | undefined): string | null {
  const text = name?.replace(/\s+/g, ' ').trim()
  if (!text || AMOUNT.test(text) || CONTACT.test(text)) return null
  return text.length > 70 ? `${text.slice(0, 69).trimEnd()}…` : text
}

const matches = (pattern: string, path: string) => {
  const [wanted, given] = [pattern.split('/'), path.split('/')]
  return wanted.length === given.length && wanted.every((part, index) => part.startsWith(':') || part === given[index])
}

export function titleFor(pathname: string, name?: string | null): string {
  const path = pathname.replace(/\/+$/, '') || '/'
  const pattern = path in PAGE_TITLES ? path : Object.keys(PAGE_TITLES).find((item) => matches(item, path))
  const title: PageTitle = pattern ? PAGE_TITLES[pattern] : 'Page introuvable'
  const shown = safeName(name)
  const page = typeof title === 'string' ? title : shown ? title[1].replace('{nom}', () => shown) : title[0]
  return `${page} · ${SITE_NAME}`
}

let currentPath = '/'
let currentName: string | null = null
const show = () => {
  document.title = titleFor(currentPath, currentName)
}

/** À poser une seule fois, au-dessus de toutes les pages. */
export function usePageTitle(pathname: string) {
  useEffect(() => {
    currentPath = pathname
    show()
  }, [pathname])
}

/** Nom de ce que la page montre (séance, recette, dette…). Oublié en quittant la page. */
export function useTitleName(name: string | null | undefined) {
  useEffect(() => {
    currentName = name ?? null
    show()
    return () => {
      currentName = null
      show()
    }
  }, [name])
}
