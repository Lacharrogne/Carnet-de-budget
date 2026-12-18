/**
 * Couleurs des graphiques, tirées de l'identité « Pop autocollant ».
 *
 * Palette catégorielle vérifiée (daltonisme, écart de teinte, clarté) sur
 * fond blanc, dans cet ordre : Électrique, Tomate, Pomme, Soleil foncé,
 * Bonbon. Ne pas réordonner ni en ajouter une sixième : au-delà, regrouper en
 * « Autres » (gris). Trois teintes passent sous 3:1 de contraste : elles sont
 * toujours accompagnées d'une étiquette ou d'une légende chiffrée.
 */
export const SERIES_COLORS = ['#4361ff', '#ff5b3a', '#2bc07e', '#e8a200', '#ff8ac8'] as const
export const OTHER_COLOR = '#c9bfd0'
export const SERIES_TEXT = ['#ffffff', '#22183a', '#22183a', '#22183a', '#22183a'] as const

export function seriesColor(slot: number): string {
  return slot >= 0 && slot < SERIES_COLORS.length ? SERIES_COLORS[slot] : OTHER_COLOR
}

export function seriesText(slot: number): string {
  return slot >= 0 && slot < SERIES_TEXT.length ? SERIES_TEXT[slot] : '#22183a'
}

/** Revenus (Pomme) et dépenses (Tomate) : même paire partout dans l'app. */
export const INCOME_COLOR = '#2bc07e'
export const EXPENSE_COLOR = '#ff5b3a'
/** Série de comparaison (mois précédent) : en retrait. */
export const MUTED_COLOR = '#9a8fa8'

/** Rampe séquentielle Tomate pour l'intensité des dépenses d'un jour. */
export const EXPENSE_RAMP = ['#f3ede6', '#ffe0d6', '#ffb8a3', '#ff8a6b', '#ff5b3a'] as const

export const INK = '#22183a'
export const INK_SECONDARY = '#554b6a'
export const GRID = '#e4dce6'
