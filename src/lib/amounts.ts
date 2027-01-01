/** Montants réglés au curseur : plages, crans et durées. Tout est pur et testé. */

/** Montant tapé (« 42,50 », « 1 200 ») ; `null` s'il est vide ou illisible. */
export function amountOf(text: string): number | null {
  if (!text.trim()) return null
  const value = parseAmount(text)
  return Number.isFinite(value) && value >= 0 ? value : null
}

/** Arrondi au centime : 507,55499999999995 → 507,55. */
export function cents(value: number): number {
  return Math.sign(value) * (Math.round((Math.abs(value) + Number.EPSILON) * 100) / 100)
}

/** Nombre tapé (« 1 234,56 », « 1.234,56 », « 1,234.56 ») ; 0 si vide, NaN si illisible. */
export function parseDecimal(text: string): number {
  const compact = text.replace(/\s/g, '')
  // Point après la virgule : écriture anglaise, la virgule sépare les milliers.
  if (/^-?\d{1,3}(,\d{3})+\.\d*$/.test(compact)) return Number(compact.replace(/,/g, ''))
  if (/,.*\./.test(compact)) return NaN
  return Number(compact.includes(',') ? compact.replace(/\./g, '').replace(',', '.') : compact)
}

/** Au-delà, c'est une faute de frappe (un numéro collé, un zéro qui reste enfoncé). */
export const MAX_AMOUNT = 999_999_999

/** Montant tapé, au centime près ; NaN s'il est illisible ou démesuré. */
export function parseAmount(text: string): number {
  const value = cents(parseDecimal(text))
  return Math.abs(value) > MAX_AMOUNT ? NaN : value
}

/** Montant placé dans un champ de saisie : 45.3 → « 45,30 », 300 → « 300 ». */
export function amountText(value: number): string {
  const rounded = cents(value)
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace('.', ',')
}

/** Cran du curseur selon la plage : 1 € sur 200 €, 5 € sur 1 000 €, 50 € sur 10 000 €. */
export function amountStep(max: number): number {
  if (max <= 200) return 1
  if (max <= 1_000) return 5
  if (max <= 3_000) return 10
  if (max <= 10_000) return 50
  return 100
}

/** Premier montant rond au-dessus : 312 → 400, 1 240 → 1 500. */
export function roundCeiling(value: number): number {
  if (value <= 100) return 100
  const unit = 10 ** Math.floor(Math.log10(value))
  const rounded = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((step) => step * unit >= value) ?? 10
  return rounded * unit
}

/** Nombre de mois pour couvrir un montant, `null` si on ne met rien. */
export function monthsToCover(amount: number, monthly: number | null): number | null {
  if (monthly === null || monthly <= 0) return null
  // Un centime d'arrondi ne doit pas ajouter un mois.
  return Math.max(0, Math.ceil(amount / monthly - 1e-6))
}

/** 8 → « 8 mois », 12 → « 1 an », 27 → « 2 ans et 3 mois ». */
export function formatMonths(months: number): string {
  if (months < 12) return `${months} mois`
  const years = Math.floor(months / 12)
  const rest = months % 12
  const label = `${years} an${years > 1 ? 's' : ''}`
  return rest === 0 ? label : `${label} et ${rest} mois`
}
