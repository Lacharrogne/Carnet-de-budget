import type { BudgetCategoryId } from '../types/budget'

/**
 * Pré-remplissage d'une dépense depuis un lien (ex. le Carnet de recettes qui
 * propose d'enregistrer les courses dans le budget).
 *
 * Le lien ne fait que PROPOSER : rien n'est enregistré tant que la personne
 * n'a pas validé le formulaire. Toutes les valeurs reçues sont filtrées — un
 * lien est une donnée externe, on n'en garde que ce qui est plausible.
 */
export type TransactionPrefill = {
  title: string
  amount: string
  category: BudgetCategoryId
  note: string
}

/** Catégories de DÉPENSE qu'un lien a le droit de proposer. */
const PREFILL_CATEGORIES: readonly BudgetCategoryId[] = [
  'groceries',
  'restaurant',
  'leisure',
  'health',
  'transport',
  'shopping',
  'subscriptions',
  'other',
]

const MAX_TITLE_LENGTH = 80
const MAX_NOTE_LENGTH = 200
const MAX_AMOUNT = 100_000

function cleanText(value: string | null, maxLength: number) {
  return (value ?? '')
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim()
    .slice(0, maxLength)
}

function cleanAmount(value: string | null) {
  const raw = (value ?? '').trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return ''
  const amount = Number(raw)
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return ''
  return amount.toFixed(2).replace('.', ',')
}

/**
 * Lit les paramètres `titre`, `montant`, `categorie` et `note`.
 * Renvoie `null` si le lien ne contient rien d'exploitable.
 */
export function parseTransactionPrefill(
  params: URLSearchParams,
): TransactionPrefill | null {
  const title = cleanText(params.get('titre'), MAX_TITLE_LENGTH)
  const amount = cleanAmount(params.get('montant'))
  const note = cleanText(params.get('note'), MAX_NOTE_LENGTH)
  const requestedCategory = params.get('categorie') as BudgetCategoryId | null
  const category =
    requestedCategory && PREFILL_CATEGORIES.includes(requestedCategory)
      ? requestedCategory
      : 'other'

  if (!title && !amount) return null

  return { title, amount, category, note }
}

/** Paramètres à retirer de l'adresse une fois le formulaire pré-rempli. */
export const PREFILL_PARAM_KEYS = ['titre', 'montant', 'categorie', 'note', 'source'] as const
