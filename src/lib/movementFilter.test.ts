import { describe, expect, it } from 'vitest'

import { suggestCategory } from '../services/categorizationService'
import { getBudgetUsages } from '../services/budgetStatsService'
import { detectSubscriptions } from '../services/subscriptionDetectionService'
import type { RecurringPayment, Transaction } from '../types/budget'
import { decodeCsv, findKnownRows, guessColumns, parseCsv } from './csvImport'
import {
  NO_FILTERS, categoryMonthLink, filterMovements, hasFilters, readMovementFilters, sumMovements, writeMovementFilters,
  type MovementFilters,
} from './movementFilter'

const move = (title: string, amount: number, values: Partial<Transaction> = {}): Transaction => ({
  id: `${title}-${values.date ?? ''}`, title, amount, type: 'expense', category: 'other', accountId: 'a', date: '2026-12-10', ...values,
})

describe('recherche et filtres des mouvements', () => {
  const list = [
    move('Café du marché', 4.5, { category: 'restaurant', date: '2026-12-01' }),
    move('Loyer', 850, { category: 'housing', date: '2026-12-05', note: 'Décembre' }),
    move('Salaire', 2100, { type: 'income', category: 'salary', date: '2026-11-30' }),
    move('Vers Livret', 200, { type: 'transfer', category: 'transfer', toAccountId: 'b', date: '2026-12-06' }),
  ]
  const names = {
    accountName: (id?: string) => (id === 'a' ? 'Compte courant' : id === 'b' ? 'Livret A' : 'Compte inconnu'),
    categoryName: (id: string) => ({ housing: 'Logement', restaurant: 'Restaurants', salary: 'Revenus' })[id] ?? 'Autre',
  }
  const titles = (change: Partial<MovementFilters>) =>
    filterMovements(list, { ...NO_FILTERS, ...change }, names).map(({ title }) => title)

  it('trouve sans accents, dans le désordre, par note, catégorie, compte ou montant', () => {
    expect(titles({ search: 'marche cafe' })).toEqual(['Café du marché'])
    expect(titles({ search: 'DECEMBRE' })).toEqual(['Loyer'])
    expect(titles({ search: 'logement' })).toEqual(['Loyer'])
    expect(titles({ search: 'livret' })).toEqual(['Vers Livret'])
    expect(titles({ search: '4,50' })).toEqual(['Café du marché'])
    expect(titles({ search: '850 €' })).toEqual(['Loyer'])
    expect(titles({ search: '850 CHF' })).toEqual(['Loyer'])
    expect(titles({ search: 'inconnu' })).toEqual([])
  })

  it('combine les filtres', () => {
    expect(titles({ from: '2026-12-01', to: '2026-12-05' })).toEqual(['Loyer', 'Café du marché'])
    expect(titles({ min: '200', max: '850,00' })).toEqual(['Vers Livret', 'Loyer'])
    expect(titles({ accountId: 'b' })).toEqual(['Vers Livret'])
    expect(titles({ sort: 'highest' })[0]).toBe('Salaire')
    expect(titles({ type: 'income', category: 'housing' })).toEqual([])
  })

  it('additionne la sélection sans compter les virements', () => {
    expect(sumMovements(list)).toEqual({ income: 2100, expenses: 854.5, net: 1245.5, setAside: { total: 0, invested: 0 }, transfers: 1 })
  })

  it('garde les filtres dans l’adresse, sans toucher au reste', () => {
    const filters: MovementFilters = { ...NO_FILTERS, search: 'a & b', type: 'expense', category: 'housing', from: '2026-12-01', min: '1,5', sort: 'lowest' }
    const params = writeMovementFilters(new URLSearchParams('action=new'), filters)
    expect(params.get('action')).toBe('new')
    expect(readMovementFilters(new URLSearchParams(params.toString()))).toEqual(filters)
    expect(readMovementFilters(new URLSearchParams('type=x&tri=x&du=hier'))).toEqual(NO_FILTERS)
    expect(hasFilters(NO_FILTERS)).toBe(false)
    expect(categoryMonthLink('housing', '2026-02')).toBe('/transactions?categorie=housing&du=2026-02-01&au=2026-02-28')
  })
})

describe('relevés de banque', () => {
  it('saute les lignes d’en-tête et lit les cellules sur plusieurs lignes', () => {
    const csv = parseCsv('Compte courant n° 123\nSolde au 05/12/2026 : 1 234,56 €\n\nDate;Libellé;Débit euros;Crédit euros;\n01/12/2026;"PAIEMENT\n CARTE ""CB""";12,00;;\n02/12/2026;VIREMENT;;50,00;\n')
    expect(csv.headers.slice(0, 4)).toEqual(['Date', 'Libellé', 'Débit euros', 'Crédit euros'])
    expect(csv.rows.map((row) => row[1])).toEqual(['PAIEMENT CARTE "CB"', 'VIREMENT'])
  })

  it('devine les bonnes colonnes', () => {
    expect(guessColumns(['Date opération', 'Date valeur', 'Libellé opération', 'Montant', 'Devise'])).toMatchObject({ date: 0, label: 2, amount: 3 })
    expect(guessColumns(['dateOp', 'dateVal', 'label', 'category', 'amount'])).toMatchObject({ date: 0, label: 2, amount: 4 })
    expect(guessColumns(['Date de comptabilisation', 'Libelle simplifie', 'Reference', 'Type operation', 'Debit', 'Credit'])).toMatchObject({ label: 1, debit: 4, credit: 5, amount: -1 })
  })

  it('lit les accents des fichiers Windows', () => {
    expect(decodeCsv(new Uint8Array([0x4c, 0x69, 0x62, 0x65, 0x6c, 0x6c, 0xe9]).buffer)).toBe('Libellé')
    expect(decodeCsv(new TextEncoder().encode('Libellé').buffer as ArrayBuffer)).toBe('Libellé')
  })

  it('repère ce qui est déjà noté, autant de fois que c’est noté', () => {
    const rows = [1, 2, 3].map((index) => ({ index, date: '2026-12-10', amount: 2, type: 'expense' }))
    const noted = [move('café', 2), move('café', 2, { accountId: 'b' }), move('épargne', 2, { type: 'transfer', accountId: 'b', toAccountId: 'a' })]
    expect([...findKnownRows(rows, noted, 'a')]).toEqual([1])
    expect([...findKnownRows([{ ...rows[0], type: 'income' }], noted, 'a')]).toEqual([1])
  })
})

describe('catégorie proposée', () => {
  it.each([
    ['PAIEMENT CB CARREFOUR 12/03', 'groceries'], ['UBER EATS PARIS', 'restaurant'], ['UBER TRIP', 'transport'], ['Alimentation générale', null],
    ['Décoration maison', null], ['Cadeau anniversaire', null], ['PRLV SEPA FREE MOBILE', 'subscriptions'], ['H&M', 'shopping'],
    ['BOULANGERIE PAUL', 'restaurant'], ['Boulanger', 'shopping'], ['Pret a manger', 'restaurant'], ['TotalEnergies', 'transport'], ['Bar des amis', 'restaurant'],
    ['Billets de train', 'transport'], ['Prélèvement EDF', 'housing'], ['Netflix.com', 'subscriptions'],
  ])('%s → %s', (label, category) => expect(suggestCategory(label, undefined, 'expense')).toBe(category))

  it('tient compte du sens', () => {
    expect(suggestCategory('Salaire de décembre', undefined, 'income')).toBe('salary')
    expect(suggestCategory('Salaire femme de ménage', undefined, 'expense')).toBeNull()
    expect(suggestCategory('Remboursement Carrefour', undefined, 'income')).toBe('groceries')
    expect(suggestCategory('Virement Carrefour', undefined, 'income')).toBeNull()
  })

  it('préfère le libellé connu le plus précis', () => {
    const history = new Map([['amazon', 'shopping'], ['amazon prime', 'subscriptions']] as const)
    expect(suggestCategory('AMAZON PRIME FR', history)).toBe('subscriptions')
    expect(suggestCategory('Amazonie voyage', history)).toBeNull()
  })
})

describe('budget tenu ou dépassé', () => {
  const status = (spent: number, limit: number) =>
    getBudgetUsages([move('x', spent)], [{ id: '1', category: 'other', limit, month: '2026-12' }], '2026-12')[0].status
  it('ne dit « dépassé » qu’au-delà de la limite', () => {
    expect(status(100, 100)).toBe('warning')
    expect(status(99.7, 100)).toBe('warning')
    expect(status(100.01, 100)).toBe('danger')
    expect(status(20, 0)).toBe('danger')
    expect(status(74, 100)).toBe('safe')
  })
})

describe('abonnements repérés', () => {
  const found = (dates: string[], title = 'Netflix', tracked: string[] = []) =>
    detectSubscriptions(
      dates.map((date) => move(title, 13.49, { date })),
      tracked.map((name) => ({ title: name }) as RecurringPayment),
      '2026-12-25',
    ).length
  it('garde les paiements mensuels récents, pas les achats fréquents ni les abonnements arrêtés', () => {
    expect(found(['2026-10-05', '2026-11-05', '2026-12-05'])).toBe(1)
    expect(found(['2026-10-05', '2026-12-05'])).toBe(1)
    expect(found(['2026-11-02', '2026-11-09', '2026-11-16', '2026-12-02', '2026-12-09'], 'Baguette')).toBe(0)
    expect(found(['2026-03-05', '2026-04-05'])).toBe(0)
    expect(found(['2025-01-05', '2026-12-05'])).toBe(0)
    expect(found(['2026-11-05', '2026-12-05'], 'PRLV SEPA NETFLIX COM', ['Netflix'])).toBe(0)
  })
})
