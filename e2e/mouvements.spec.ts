import type { Page } from '@playwright/test'

import { expect, expectPageOk, setOffline, test, waitForOfflineCopy, USER_ID, type Row } from './fakeAccount'

const ACCOUNT_ID = '99999999-1111-4111-8111-111111111111'
const pad = (value: number) => String(value).padStart(2, '0')

/** Ce que fait `save_movement` pour une dépense ou un revenu simple. */
function saveMovement(params: Row, tables: Record<string, Row[]>) {
  const row = params.p_row as Row
  const account = tables.accounts.find((item) => item.id === row.account_id)!
  const known = tables.transactions.find((item) => item.id === params.p_id)
  if (!known) {
    tables.transactions.push({ ...row, id: params.p_id, user_id: params.p_owner })
    const sign = row.type === 'income' ? 1 : -1
    account.balance = Number(account.balance) + sign * Number(row.amount)
  }
  return {
    status: known ? 'already' : 'saved',
    transaction: known ?? tables.transactions[tables.transactions.length - 1],
    accounts: { [ACCOUNT_ID]: account.balance },
  }
}

test.beforeEach(({ account }) => {
  account.tables = {
    accounts: [
      {
        id: ACCOUNT_ID,
        user_id: USER_ID,
        name: 'Compte courant',
        type: 'current',
        balance: 1000,
        emoji: '🏦',
        color_class: '',
        holder: '',
      },
    ],
    transactions: [],
  }
  account.procedures.save_movement = saveMovement
})

/** Le lien que les recettes utilisent aussi pour noter un ticket de caisse. */
async function openExpense(page: Page) {
  await page.goto('/transactions?action=new&titre=Marché&montant=42.5')
  await expect(page.getByRole('dialog')).toBeVisible()
}
const submit = (page: Page) => page.getByRole('dialog').locator('button[type=submit]')

test('une dépense change le solde, une seule fois', async ({ page, account }) => {
  await openExpense(page)
  await submit(page).dblclick()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Marché').first()).toBeVisible()
  expect(account.rows('transactions')).toHaveLength(1)
  expect(account.rows('accounts')[0].balance).toBe(957.5)

  // Sans recharger : le solde affiché doit suivre.
  await page.getByRole('link', { name: 'Comptes' }).filter({ visible: true }).first().click()
  await expect(page.getByText(/957,50/).first()).toBeVisible()
  await page.reload()
  await expect(page.getByText(/957,50/).first()).toBeVisible()
})

test('une réponse perdue ne compte pas la dépense deux fois', async ({ page, account }) => {
  await openExpense(page)
  account.loseNextReply('save_movement')
  await submit(page).click()
  await expect(page.getByText('Marché').first()).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.goto('/comptes')
  await expect(page.getByText(/957,50/).first()).toBeVisible()
  expect(account.rows('transactions')).toHaveLength(1)
  expect(account.rows('accounts')[0].balance).toBe(957.5)
})

test('une dépense notée sans réseau part au retour', async ({ page, account }) => {
  await openExpense(page)
  await waitForOfflineCopy(page, 'AccountsPage')
  await setOffline(page, account, true)
  await submit(page).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Marché').first()).toBeVisible()
  // Carnet rouvert, toujours sans réseau.
  await page.reload()
  await expect(page.getByText('Marché').first()).toBeVisible()
  expect(account.rows('transactions')).toHaveLength(0)

  await setOffline(page, account, false)
  await expect.poll(() => account.rows('transactions').length, { timeout: 20_000 }).toBe(1)
  expect(account.rows('accounts')[0].balance).toBe(957.5)
})

test('une charge fixe confirmée est notée et n’est plus demandée', async ({ page, account }) => {
  const now = new Date()
  const before = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  account.tables.recurring_payments = [
    {
      id: '55555555-1111-4111-8111-111111111111',
      user_id: USER_ID,
      account_id: ACCOUNT_ID,
      title: 'Loyer',
      amount: 650,
      category: 'housing',
      day_of_month: now.getDate(),
      is_active: true,
      type: 'expense',
      settled_until: `${before.getFullYear()}-${pad(before.getMonth() + 1)}-${pad(before.getDate())}`,
    },
  ]
  await page.goto('/')
  await page.getByRole('button', { name: /^Loyer : c/ }).click()
  await expect.poll(() => account.rows('accounts')[0].balance).toBe(350)
  await page.reload()
  await expect(page.getByText(/350,00/).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /^Loyer : c/ })).toHaveCount(0)
})

test('un onglet resté ouvert après une mise en ligne récupère la page', async ({ page, account }) => {
  let missing = 0
  // Sur le contexte : le service worker charge aussi des fichiers.
  await page.context().route('**/assets/SettingsPage-*.js', (route) => {
    missing += 1
    return missing === 1 ? route.fulfill({ status: 404, body: '' }) : route.fallback()
  })
  await expectPageOk(page, '/reglages')
  await expect(page.getByText('petit accroc')).toHaveCount(0)
  await expect.poll(() => missing).toBeGreaterThan(1)
  await expect(page.locator('h1').filter({ visible: true }).first()).toBeVisible()
  expect(account.rows('client_errors')).toEqual([])
})

test('les pages s’ouvrent sans erreur sur un téléphone', async ({ page }) => {
  for (const path of ['/', '/transactions', '/comptes', '/budgets', '/calendrier', '/statistiques', '/objectifs', '/dettes', '/abonnements', '/patrimoine', '/investissements', '/gerer', '/analyse', '/reglages']) {
    await expectPageOk(page, path)
  }
})
