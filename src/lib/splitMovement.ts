import type { BudgetCategoryId, Transaction } from '../types/budget'
import { cents, parseAmount } from './amounts'

/**
 * Un ticket réparti entre plusieurs catégories : le montant total reste celui
 * qui a été tapé, chaque partie en retire un morceau, et le reste va à la
 * catégorie principale. Chaque morceau devient un mouvement comme les autres.
 */
export type SplitPart = { id: string; category: BudgetCategoryId; amount: string }

/** Nom propre à chaque partie : un seul achat ne doit pas passer pour une habitude. */
export const partTitle = (title: string, categoryName: string) => `${title} (${categoryName})`
const isPartOf = (title: string, mainTitle: string) => title.startsWith(`${mainTitle} (`)

/** Ce qui reste à la catégorie principale (les montants illisibles comptent pour 0). */
export function restAfterParts(total: number, parts: SplitPart[]) {
  return cents(parts.reduce((rest, part) => rest - (parseAmount(part.amount) || 0), total))
}

/** Ce qui empêche d'enregistrer la répartition, ou une chaîne vide. */
export function splitProblem(total: number, parts: SplitPart[], nameOf: (id: BudgetCategoryId) => string) {
  const wrong = parts.find((part) => !(parseAmount(part.amount) > 0))
  if (wrong) return `Indiquez un montant pour « ${nameOf(wrong.category)} », ou retirez cette ligne.`
  if (parts.length > 0 && restAfterParts(total, parts) <= 0) {
    return 'Les parties dépassent ou égalent le montant total. Il doit rester quelque chose à la catégorie principale.'
  }
  return ''
}

/** Une partie notée sort du formulaire : réessayer ne la note pas deux fois. */
export function withoutSavedPart<T extends { amount: string; parts?: SplitPart[] }>(values: T, id: string): T {
  const saved = values.parts?.find((part) => part.id === id)
  if (!saved) return values
  return {
    ...values,
    amount: restAfterParts(parseAmount(values.amount), [saved]).toFixed(2).replace('.', ','),
    parts: values.parts?.filter((part) => part.id !== id),
  }
}

/** Totaux des tickets répartis parmi ces mouvements d'un même jour. */
export function splitTickets<T extends Pick<Transaction, 'amount'> & { title: string }>(movements: T[]) {
  return movements.flatMap((main) => {
    const pieces = movements.filter((item) => isPartOf(item.title, main.title))
    if (pieces.length === 0) return []
    const all = [main, ...pieces]
    return [{ pieces: all, amount: cents(all.reduce((sum, item) => sum + item.amount, 0)) }]
  })
}
