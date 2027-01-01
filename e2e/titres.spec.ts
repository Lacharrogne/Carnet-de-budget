import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'

import { expect, test, USER_ID } from './fakeAccount'

const SITE = 'Carnet de budget'
/** Adresse, titre attendu, route d'`App.tsx`. */
const TITLES: [path: string, title: string, route: string][] = (
  [
    ['/', 'Accueil'],
    ['/comptes', 'Comptes'],
    ['/transactions', 'Transactions'],
    ['/budgets', 'Budgets'],
    ['/abonnements', 'Abonnements'],
    ['/recurrents', 'Abonnements'],
    ['/dettes', 'Dettes'],
    ['/patrimoine', 'Patrimoine'],
    ['/investissements', 'Investissements'],
    ['/objectifs', 'Objectifs'],
    ['/calendrier', 'Calendrier'],
    ['/statistiques', 'Statistiques'],
    ['/stats', 'Statistiques'],
    ['/reglages', 'Réglages'],
    ['/gerer', 'Gérer'],
    ['/analyse', 'Analyse'],
    ['/avis', 'Votre avis'],
    ['/nulle-part', 'Page introuvable'],
  ] as const
).map(([path, title]) => [path, title, path])
/** Mènent à l'accueil quand on est connecté. */
const REDIRECTS = ['/auth', '/rejoindre/:code']

test.beforeEach(({ account }) => {
  account.tables.accounts = [
    { id: '99999999-1111-4111-8111-111111111111', user_id: USER_ID, name: 'Compte courant', type: 'current', balance: 1000, emoji: '🏦', color_class: '', holder: '' },
  ]
  const debt = { user_id: USER_ID, total_amount: 5000, remaining_amount: 3000, monthly_payment: 200, interest_rate: 0, creditor: 'Banque', notes: '', created_at: '2026-01-05T10:00:00Z' }
  account.tables.debts = [
    { ...debt, id: '55555555-1111-4111-8111-111111111111', title: 'Prêt voiture' },
    { ...debt, id: '55555555-2222-4222-8222-222222222222', title: 'Prêt 1500' },
  ]
})

const expectTitle = (page: Page, title: string) => expect(page, title).toHaveTitle(`${title} · ${SITE}`)

/** Ouvre une adresse sans recharger la page, comme un lien du carnet. */
const follow = (page: Page, path: string) =>
  page.evaluate((to) => {
    window.history.pushState(null, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)

test('chaque page a son titre : lien direct, changement de page, retour arrière', async ({ page }) => {
  test.setTimeout(120_000)
  // Une page ajoutée à `App.tsx` doit l'être ici aussi.
  const routes = [...readFileSync('src/App.tsx', 'utf8').matchAll(/path="([^"]+)"/g)].map((match) => match[1])
  const visited = TITLES.map(([, , route]) => route)
  expect(routes.filter((route) => route !== '*' && !visited.includes(route) && !REDIRECTS.includes(route))).toEqual([])

  for (const [path, title] of TITLES) {
    await page.goto(path)
    await expectTitle(page, title)
  }
  // Sans rechargement : aucun titre ne doit rester de la page d'avant.
  for (const [path, title] of TITLES) {
    await follow(page, path)
    await expectTitle(page, title)
  }
  for (const [path, title] of TITLES.slice(0, -1).reverse()) {
    await page.goBack()
    await expect(page).toHaveURL(path)
    await expectTitle(page, title)
  }
})

test('une dette ouverte donne son nom à l’onglet, jamais un montant', async ({ page }) => {
  await page.goto('/dettes')
  for (const [name, title] of [['Prêt voiture', 'Prêt voiture'], ['Prêt 1500', 'Dettes']]) {
    await page.locator('article').filter({ hasText: name }).getByRole('button', { name: /Modifier/ }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectTitle(page, title)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expectTitle(page, 'Dettes')
  }
})

test('sans compte, l’onglet dit « Connexion » ou « Créer un compte », sur toutes les adresses', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.clear())
  await page.goto('/auth?inscription')
  await expectTitle(page, 'Créer un compte')
  await page.goto('/dettes')
  await expect(page).toHaveTitle(/^(Connexion|Créer un compte) · Carnet de budget$/)
})
