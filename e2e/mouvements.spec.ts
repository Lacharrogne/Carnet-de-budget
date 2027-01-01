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

test('supprimer un mouvement rend l’argent au compte', async ({ page, account }) => {
  // Sans la fonction SQL : l'ancien chemin doit donner le même résultat.
  delete account.procedures.save_movement
  await openExpense(page)
  await submit(page).click()
  await expect.poll(() => account.rows('accounts')[0].balance).toBe(957.5)
  await page.getByRole('button', { name: 'Supprimer cette transaction' }).click()
  await page.getByRole('button', { name: 'Supprimer la transaction' }).click()
  await expect.poll(() => account.rows('accounts')[0].balance).toBe(1000)
  expect(account.rows('transactions')).toHaveLength(0)
})

test('les filtres tiennent après un rechargement et par un lien', async ({ page, account }) => {
  const now = new Date()
  const month = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
  const row = (id: number, title: string, amount: number, category: string, date: string) => ({
    id: `44444444-1111-4111-8111-11111111111${id}`, user_id: USER_ID, account_id: ACCOUNT_ID, title, amount, category, date, type: 'expense',
  })
  account.tables.transactions = [
    row(1, 'Épicerie du coin', 42.5, 'groceries', `${month}-01`),
    row(2, 'Cinéma', 11, 'leisure', `${month}-01`),
    row(3, 'Vieux marché', 30, 'groceries', '2020-01-05'),
  ]
  await page.goto('/transactions')
  await page.getByLabel('Rechercher une transaction').pressSequentially('epicerie')
  await expect(page.getByRole('heading', { name: '1 résultat' })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Rechercher une transaction')).toHaveValue('epicerie')
  await expect(page.getByRole('heading', { name: '1 résultat' })).toBeVisible()

  await page.goto(`/transactions?type=expense&categorie=groceries&du=${month}-01&au=${month}-31`)
  await expect(page.getByRole('heading', { name: '1 résultat' })).toBeVisible()
  await expect(page.getByText('Vieux marché')).toHaveCount(0)
})

test('importer deux fois le même relevé ne double rien', async ({ page, account }) => {
  // Comme l'exportent beaucoup de banques : quelques lignes avant le tableau, et des accents d'un autre âge.
  const text = 'Compte n° 123\nSolde;1 000,00\n\nDate opération;Date valeur;Libellé;Débit;Crédit\n20/12/2025;21/12/2025;CARTE MARCHÉ;-45,20;\n18/12/2025;18/12/2025;SALAIRE;;2 100,00\n'
  const file = { name: 'releve.csv', mimeType: 'text/csv', buffer: Buffer.from(text, 'latin1') }
  await page.goto('/transactions')
  for (const count of [2, 0]) {
    await page.getByRole('button', { name: 'Importer', exact: true }).click()
    await page.locator('input[type=file]').setInputFiles(file)
    const confirm = page.getByRole('button', { name: new RegExp(`^Importer ${count} transaction`) })
    await expect(confirm).toBeVisible()
    if (count === 0) break
    await confirm.click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  expect(account.rows('transactions')).toHaveLength(2)
  expect(account.rows('accounts')[0].balance).toBe(3054.8)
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

for (const [path, title] of [
  ['/transactions', 'Courses du soir'],
  ['/abonnements', 'Internet'],
  ['/objectifs', 'Vacances'],
  ['/dettes', 'Prêt voiture'],
  ['/investissements', 'Fonds monde'],
]) {
  test(`${path} ouvert par le menu « + » : la saisie survit à un rechargement`, async ({ page }) => {
    const field = page.getByRole('dialog').locator('input[type=text], input:not([type])').first()
    await page.goto(`${path}?action=new`)
    await field.fill(title)
    await page.reload()
    await expect(field).toHaveValue(title)

    // Abandonner efface aussi le brouillon.
    await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading').first()).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
}

test('l’export PDF ouvre la feuille à imprimer', async ({ page, context }) => {
  // La boîte d'impression bloquerait le test.
  await context.addInitScript(() => (window.print = () => undefined))
  await openExpense(page)
  await submit(page).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  for (const [path, name] of [['/transactions', 'Exporter PDF'], ['/statistiques', 'Relevé PDF']]) {
    await page.goto(path)
    const opened = page.waitForEvent('popup')
    await page.getByRole('button', { name }).click()
    const sheet = await opened
    await expect(sheet.locator('body')).toContainText(/42,50/)
    await sheet.close()
  }
})

test('un lien d’invitation se retrouve après rechargement et s’annule', async ({ page, account }) => {
  account.tables.budget_invites = []
  account.procedures.list_budget_shares = () => []
  account.procedures.create_budget_invite = () => {
    const code = 'a'.repeat(32)
    const expires_at = new Date(Date.now() + 7 * 86_400_000).toISOString()
    account.rows('budget_invites').push({ code, owner_id: USER_ID, created_at: new Date().toISOString(), expires_at, used_at: null })
    return code
  }
  await page.goto('/reglages')
  await page.getByRole('button', { name: 'Créer un lien d’invitation' }).click()
  const link = page.getByLabel('Lien d’invitation')
  await expect(link).toHaveValue(/\/a{32}$/)
  await page.reload()
  await expect(link).toHaveValue(/\/a{32}$/)
  await page.getByRole('button', { name: 'Annuler ce lien' }).click()
  await expect(link).toHaveCount(0)
  expect(account.rows('budget_invites')).toHaveLength(0)
})

test('la devise choisie remplace l’euro sur les comptes, les placements et les graphiques', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('cb-currency', 'CHF'))
  for (const path of ['/comptes', '/investissements', '/statistiques', '/transactions', '/']) {
    await page.goto(path)
    await expect(page.locator('main .pop-title').first()).toBeVisible()
    await expect(page.locator('main')).not.toContainText('€')
  }
})

test('se déconnecter ne ferme que la session de cet appareil', async ({ page }) => {
  await page.goto('/reglages')
  const logout = page.waitForRequest(/\/auth\/v1\/logout/)
  await page.locator('main').getByRole('button', { name: 'Se déconnecter' }).click()
  expect((await logout).url()).toContain('scope=local')
})

test('le lien « Créer mon compte » de la vitrine ouvre l’inscription', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.clear())
  await page.goto('/auth?inscription')
  await expect(page.locator('input[autocomplete="new-password"]')).toBeVisible()
  await page.goto('/auth')
  await expect(page.locator('input[autocomplete="current-password"]')).toBeVisible()
})

test('un ticket se répartit entre plusieurs catégories sans changer le total', async ({ page, account }) => {
  await openExpense(page)
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Répartir entre plusieurs catégories' }).click()
  await dialog.getByLabel('Catégorie de la partie 1').selectOption('shopping')
  await submit(page).click()
  await expect(dialog.getByText(/Indiquez un montant/)).toBeVisible()
  await dialog.getByLabel('Montant de la partie 1').fill('12,50')
  await expect(dialog.getByText(/Reste en .*30,00/)).toBeVisible()

  // La base refuse le reste une fois : la partie déjà notée ne doit pas être doublée.
  let calls = 0
  await page.route('**/rpc/save_movement', (route) => {
    calls += 1
    if (calls !== 2) return route.fallback()
    return route.fulfill({ status: 400, json: { code: '23514', message: 'refus' } })
  })
  await submit(page).click()
  await expect(dialog.getByText(/Impossible de créer/)).toBeVisible()
  await expect(dialog.getByLabel('Montant', { exact: true })).toHaveValue('30,00')
  await submit(page).click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => account.rows('transactions').map((row) => [row.category, Number(row.amount)]).sort()).toEqual([
    ['other', 30],
    ['shopping', 12.5],
  ])
  expect(account.rows('accounts')[0].balance).toBe(957.5)
})

test('un remboursement baisse la dépense sans gonfler les revenus', async ({ page, account }) => {
  account.tables.transactions = [
    { id: crypto.randomUUID(), user_id: USER_ID, title: 'Zara', amount: 120, type: 'expense', category: 'shopping', account_id: ACCOUNT_ID, date: new Date().toLocaleDateString('sv'), is_recurring: false },
  ]
  await page.goto('/transactions')
  await page.getByRole('button', { name: 'Noter un remboursement de Zara' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/Compté comme un remboursement/)).toBeVisible()
  await dialog.getByLabel('Montant', { exact: true }).fill('90')
  await submit(page).click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => account.rows('transactions').length).toBe(2)
  expect(account.rows('transactions')[1]).toMatchObject({ type: 'income', category: 'shopping', amount: 90 })
  expect(account.rows('accounts')[0].balance).toBe(1090)
  await expect(page.getByText('Remboursement', { exact: true })).toBeVisible()

  // Même chiffre sur la page des mouvements et sur l'accueil : 30, pas 120.
  await expect(page.getByText(/^30,00/).first()).toBeVisible()
  await expect(page.getByText(/^120,00/)).toHaveCount(0)
})

test('un écart avec la banque se note comme une dépense ou se corrige', async ({ page, account }) => {
  account.tables.transactions = ['2', '1'].map((days) => ({
    id: crypto.randomUUID(), user_id: USER_ID, title: 'Boulangerie', amount: 8.4, type: 'expense', category: 'groceries', account_id: ACCOUNT_ID,
    date: new Date(Date.now() - Number(days) * 86_400_000).toLocaleDateString('sv'), is_recurring: false,
  }))
  await page.goto('/comptes')
  const open = page.getByRole('button', { name: 'Comparer Compte courant avec la banque' })
  const dialog = page.getByRole('dialog')
  const bank = dialog.getByLabel(/Solde affiché par votre banque/)

  await open.click()
  await bank.fill('1000')
  await expect(dialog.getByText('Les deux soldes sont identiques.')).toBeVisible()
  await bank.fill('1008,40')
  await expect(dialog.getByText(/« Boulangerie ».*noté deux fois/)).toBeVisible()

  // Il manque une dépense : elle est notée, et le solde suit.
  await bank.fill('976,60')
  await expect(dialog.getByText(/noté deux fois/)).toHaveCount(0)
  await dialog.getByLabel('Nom', { exact: true }).fill('Pharmacie')
  await dialog.getByRole('button', { name: /Santé/ }).click()
  await dialog.getByRole('button', { name: /^Noter -23,40/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => account.rows('transactions').length).toBe(3)
  expect(account.rows('transactions')[2]).toMatchObject({ title: 'Pharmacie', type: 'expense', category: 'health', amount: 23.4 })
  expect(Number(account.rows('accounts')[0].balance)).toBeCloseTo(976.6)

  // Correction seule, à découvert : aucun mouvement en plus.
  account.rows('accounts')[0].balance = 976.6
  await page.reload()
  await open.click()
  await bank.fill('50')
  await dialog.getByLabel('Le compte est à découvert').check()
  await dialog.getByRole('button', { name: 'Corriger le solde sans rien noter' }).click()
  await expect(dialog).toHaveCount(0)
  expect(account.rows('accounts')[0].balance).toBe(-50)
  expect(account.rows('transactions')).toHaveLength(3)

  // Le solde a changé ailleurs entre-temps : il n'est pas écrasé.
  await open.click()
  await bank.fill('10')
  await dialog.getByLabel('Le compte est à découvert').uncheck()
  account.rows('accounts')[0].balance = -80
  await dialog.getByRole('button', { name: 'Corriger le solde sans rien noter' }).click()
  await expect(dialog.getByRole('alert')).toContainText('vient de changer')
  expect(account.rows('accounts')[0].balance).toBe(-80)
})

test('sans compte, les réglages du carnet d’exemple proposent d’en créer un', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.clear()
    if (!window.sessionStorage.getItem('budget-auth-intent')) window.sessionStorage.setItem('budget-demo-mode', '1')
  })
  await page.goto('/reglages')
  await expect(page.getByRole('heading', { name: 'Devise' })).toBeVisible()
  await expect(page.getByText(/Se déconnecter|Déconnexion|Adresse e-mail|S’abonner/)).toHaveCount(0)
  await page.locator('main').getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page.locator('input[autocomplete="new-password"]')).toBeVisible()
})

for (const [device, width] of [['téléphone', 390], ['ordinateur', 1280]] as const) {
  test(`depuis la démo, « Créer mon carnet » ouvre l’inscription (${device})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.addInitScript(() => window.localStorage.clear())
    await page.goto('/')
    await expect(page.locator('input[autocomplete="current-password"]')).toBeVisible()
    await page.getByRole('button', { name: /Explorer un carnet d'exemple/ }).click()
    await page.getByRole('button', { name: /Créer mon carnet/ }).click()
    // À l'écran sans faire défiler, pas seulement dans la page.
    await expect(page.locator('input[autocomplete="new-password"]')).toBeInViewport({ ratio: 1 })
  })
}

test('le pied de page mène aux prix et à l’abonnement', async ({ page }) => {
  await page.goto('/')
  const footer = page.locator('footer')
  await expect(footer.getByRole('link', { name: 'Tarifs' })).toHaveAttribute('href', 'https://lescarnets.app/#tarifs')
  await expect(footer.getByRole('link', { name: 'Mon abonnement' })).toHaveAttribute('href', 'https://lescarnets.app/#hub')
})

test('une adresse inconnue le dit ; l’inscription et une invitation abîmée mènent à l’accueil', async ({ page }) => {
  await page.goto('/page-inexistante-test')
  await expect(page.getByRole('heading', { name: 'Cette page n’existe pas' })).toBeVisible()
  await page.getByRole('link', { name: 'Retour à l’accueil' }).click()
  await expect(page).toHaveURL(/\/$/)
  for (const path of ['/auth?inscription', '/rejoindre/abime']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/$/)
  }
})

test('sans revenu, la fin de mois juge l’argent restant et propose d’ajouter un revenu', async ({ page, account }) => {
  account.tables.accounts[0].balance = 1205.2
  account.tables.accounts.push({
    ...account.tables.accounts[0], id: crypto.randomUUID(), name: 'Livret', type: 'savings', balance: 5000,
  })
  account.tables.transactions = [
    { id: crypto.randomUUID(), user_id: USER_ID, title: 'Courses', amount: 45.3, type: 'expense', category: 'groceries', account_id: ACCOUNT_ID, date: new Date().toLocaleDateString('sv'), is_recurring: false },
  ]
  await page.goto('/')
  const card = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Votre fin de mois' }) })
  await expect(card.getByText('Estimation provisoire')).toBeVisible()
  await expect(card.getByText(/sans l’épargne/)).toBeVisible()
  await expect(card.getByText(/de peu/)).toHaveCount(0)
  await expect(card.getByText('Ajoutez vos revenus du mois pour une prévision plus fiable.')).toBeVisible()

  await card.getByRole('link', { name: 'Ajouter un revenu' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Montant', { exact: true }).fill('2000')
  await dialog.getByLabel('Titre').fill('Salaire')
  await submit(page).click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => account.rows('transactions').length).toBe(2)
  expect(account.rows('transactions')[1]).toMatchObject({ type: 'income', category: 'salary', amount: 2000 })
})

test('chaque type de mouvement ne propose que ses catégories', async ({ page, account }) => {
  account.tables.transactions = [
    { id: crypto.randomUUID(), user_id: USER_ID, title: 'Mal rangé', amount: 20, type: 'expense', category: 'salary', account_id: ACCOUNT_ID, date: new Date().toLocaleDateString('sv'), is_recurring: false },
  ]
  await page.goto('/transactions?action=new')
  const dialog = page.getByRole('dialog')
  const categories = dialog.getByRole('group', { name: 'Catégorie' })
  await expect(categories.getByRole('button')).toHaveCount(12)
  await expect(categories.getByRole('button', { name: 'Revenus' })).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Revenu', exact: true }).click()
  await expect(categories.getByRole('button')).toHaveCount(4)
  await dialog.getByLabel(/C’est un remboursement/).check()
  await expect(categories.getByRole('button', { name: 'Courses' })).toBeVisible()
  await expect(dialog.getByText(/Compté comme un remboursement/)).toBeVisible()
  await dialog.getByLabel(/C’est un remboursement/).uncheck()
  await expect(categories.getByRole('button', { name: 'Revenus', pressed: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Annuler' }).click()

  // Un mouvement déjà noté garde sa catégorie tant qu'on n'y touche pas.
  await page.getByRole('button', { name: /Modifier/ }).first().click()
  await expect(categories.getByRole('button', { name: 'Revenus', pressed: true })).toBeVisible()
  await submit(page).click()
  await expect(dialog).toHaveCount(0)
  expect(account.rows('transactions')[0]).toMatchObject({ category: 'salary', type: 'expense' })
})

test('le virement grisé dit pourquoi, et s’ouvre avec un deuxième compte', async ({ page, account }) => {
  await page.goto('/transactions?action=new')
  const transfer = page.getByRole('dialog').getByRole('button', { name: 'Virement' })
  const hint = page.getByText('Ajoutez un deuxième compte pour faire un virement')
  await expect(transfer).toBeDisabled()
  await expect(hint).toBeVisible()

  account.tables.accounts.push({ ...account.tables.accounts[0], id: crypto.randomUUID(), name: 'Livret', type: 'savings' })
  await page.reload()
  await expect(transfer).toBeEnabled()
  await expect(hint).toHaveCount(0)
})

test('le mois suivant se prépare sans écraser une limite ni changer le mois en cours', async ({ page, account }) => {
  const now = new Date()
  const key = (delta: number) => new Date(now.getFullYear(), now.getMonth() + delta, 1).toLocaleDateString('sv').slice(0, 7)
  const limits = (month: string) =>
    Object.fromEntries(account.rows('monthly_budgets').filter((row) => row.month === month).map((row) => [row.category, row.limit_amount]))
  const budget = (category: string, limit_amount: number, month: string) => ({
    id: crypto.randomUUID(), user_id: USER_ID, category, limit_amount, month, created_at: now.toISOString(),
  })
  account.tables.monthly_budgets = [budget('groceries', 400, key(0)), budget('leisure', 150, key(0))]
  await page.goto('/budgets')
  await page.getByRole('button', { name: 'Mois suivant' }).click()
  await expect(page.getByRole('heading', { name: /^Préparer / })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mois suivant' })).toBeDisabled()

  // Réglé entre-temps sur un autre appareil : cette limite doit rester.
  account.tables.monthly_budgets.push(budget('groceries', 350, key(1)))
  const copy = page.getByRole('button', { name: 'Reprendre les budgets de ce mois' })
  await copy.click()
  await expect(page.getByText('Total prévu')).toBeVisible()
  await expect(copy).toHaveCount(0)
  expect(limits(key(1))).toEqual({ groceries: 350, leisure: 150 })
  expect(limits(key(0))).toEqual({ groceries: 400, leisure: 150 })
  await expect(page.getByText('Alertes')).toHaveCount(0)

  // Les statistiques ne vont pas dans le futur.
  await page.getByRole('contentinfo').getByRole('link', { name: 'Analyse' }).click()
  await expect(page.getByRole('button', { name: 'Mois suivant' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Mois en cours' })).toHaveCount(0)
})

test('un budget à 0 € montre le dépassement, et se supprime sans toucher au reste', async ({ page, account }) => {
  const now = new Date()
  const month = now.toLocaleDateString('sv').slice(0, 7)
  const last = new Date(now.getFullYear(), now.getMonth() - 1, 1).toLocaleDateString('sv').slice(0, 7)
  const budget = (category: string, limit_amount: number, key: string) => ({
    id: crypto.randomUUID(), user_id: USER_ID, category, limit_amount, month: key, created_at: now.toISOString(),
  })
  const budgets = () => account.rows('monthly_budgets').map((row) => `${row.month === month ? '' : 'avant '}${row.category} ${row.limit_amount}`).sort()
  account.tables.monthly_budgets = [budget('restaurant', 80, month), budget('restaurant', 90, last)]
  account.tables.transactions = [{
    id: crypto.randomUUID(), user_id: USER_ID, title: 'Dîner', amount: 60, type: 'expense',
    category: 'restaurant', account_id: ACCOUNT_ID, date: `${month}-01`, is_recurring: false,
  }]
  await page.goto('/budgets')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: 'Budget utilisé à 75 %' })).toBeVisible()
  await expect(main.getByText(/Il vous reste donc\s20,00\s€/)).toBeVisible()

  await page.getByRole('slider', { name: 'Budget du mois' }).focus()
  await page.keyboard.press('Home')
  await expect.poll(budgets).toEqual(['avant restaurant 90', 'restaurant 0'])
  await expect(main.getByText(/Vous avez dépassé votre budget de\s60,00\s€/)).toBeVisible()
  await expect(main.getByText('60,00 € de trop', { exact: true })).toBeVisible()
  await expect(main.getByText(/Il vous reste|^0\s%$/)).toHaveCount(0)
  // Sur téléphone, le badge ne couvre pas le nom.
  const name = main.getByRole('heading', { name: 'Restaurants' })
  const overlaps = await name.evaluate((title) => {
    const range = document.createRange()
    range.selectNodeContents(title)
    const text = range.getBoundingClientRect()
    const badge = [...title.closest('article')!.querySelectorAll('span')].find((item) => item.textContent === 'Dépassé')!.getBoundingClientRect()
    return text.right > badge.left && text.bottom > badge.top && text.top < badge.bottom
  })
  expect(overlaps).toBe(false)

  // Limite à peine changée, puis budget supprimé : l'envoi en attente ne doit pas le recréer.
  account.tables.monthly_budgets.push(budget('leisure', 150, month))
  await page.reload()
  const slider = page.getByRole('slider', { name: 'Budget du mois' })
  await expect(slider).toHaveCount(2)
  const remove = page.getByRole('button', { name: /^Supprimer ce budget.*Restaurant/ })
  await remove.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Vos dépenses et vos autres budgets ne changent pas.')
  await dialog.getByRole('button', { name: 'Annuler' }).click()
  expect(budgets()).toHaveLength(3)
  await slider.first().focus()
  await page.keyboard.press('ArrowRight')
  await remove.click()
  await dialog.getByRole('button', { name: 'Supprimer', exact: true }).click()
  await expect(slider).toHaveCount(1)
  await page.waitForTimeout(1000)
  expect(budgets()).toEqual(['avant restaurant 90', 'leisure 150'])
  expect(account.rows('transactions')).toHaveLength(1)
  expect(account.rows('accounts')[0]?.balance).toBe(1000)
  await expect(page.getByRole('button', { name: 'Vider ce mois' })).toBeVisible()
})

test('chaque écran vide montre son Mipop, même sans réseau', async ({ page, account }) => {
  const mipop = (file: string) => page.locator(`img[src="/mipops/budget/${file}.svg"]`)
  await page.goto('/transactions')
  await expect(page.getByRole('heading', { name: 'Notez votre première dépense' })).toBeVisible()
  await expect(mipop('ticket-base')).toBeVisible()
  await page.goto('/budgets')
  await expect(mipop('ticket-idee')).toBeVisible()
  await expect(page.locator('.mipop')).toHaveCount(1)

  // Les objectifs n'ont pas encore été ouverts : leur dessin a été gardé d'avance.
  await waitForOfflineCopy(page, 'BudgetsPage')
  await expect
    .poll(() => page.evaluate(async () => Boolean(await caches.match('/mipops/budget/radis-base.svg'))), { timeout: 20_000 })
    .toBe(true)
  await setOffline(page, account, true)
  await page.goto('/objectifs')
  await mipop('radis-base').scrollIntoViewIfNeeded()
  await expect.poll(() => mipop('radis-base').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await setOffline(page, account, false)
})

test('Ticket accueille les charges fixes vides, et part à la première', async ({ page, account }) => {
  await page.goto('/abonnements')
  await expect(page.getByRole('heading', { name: 'Ajoutez vos abonnements pour voir leur coût sur un an' })).toBeVisible()
  await expect(page.locator('.mipop')).toHaveCount(1)
  account.tables.recurring_payments = [
    { id: crypto.randomUUID(), user_id: USER_ID, title: 'Internet', amount: 30, category: 'subscriptions', account_id: ACCOUNT_ID, day_of_month: 5, is_active: true, type: 'expense' },
  ]
  await page.reload()
  await expect(page.getByText('Internet').first()).toBeVisible()
  await expect(page.locator('.mipop')).toHaveCount(0)
})

/** `save_movement` et `release_savings` (migration 0038), réduits à une épargne et ses comptes. */
function savingProcedures(account: { procedures: Record<string, (params: Row, tables: Record<string, Row[]>) => unknown> }) {
  const add = (row: Row, id: unknown, tables: Record<string, Row[]>) => {
    const sign = row.type === 'income' ? 1 : -1
    const source = tables.accounts.find((item) => item.id === row.account_id)!
    source.balance = Number(source.balance) + sign * Number(row.amount)
    const goal = tables.saving_goals.find((item) => item.id === row.linked_saving_goal_id)
    if (goal && row.category === 'savings') goal.current_amount = Number(goal.current_amount) - sign * Number(row.amount)
    const written = { ...row, id, user_id: USER_ID }
    tables.transactions.push(written)
    return { written, goal }
  }
  const balances = (tables: Record<string, Row[]>) =>
    Object.fromEntries(tables.accounts.map((item) => [item.id, item.balance]))
  account.procedures.save_movement = (params, tables) => {
    const { written, goal } = add(params.p_row as Row, params.p_id, tables)
    return { status: 'saved', transaction: written, accounts: balances(tables), goals: goal ? { [String(goal.id)]: goal.current_amount } : {} }
  }
  account.procedures.release_savings = (params, tables) => {
    const moves = (params.p_moves as Row[]).map((row) => add(row, row.id, tables).written)
    const goal = tables.saving_goals.find((item) => item.id === params.p_id)!
    if (params.p_delete) {
      tables.saving_goals = tables.saving_goals.filter((item) => item !== goal)
      for (const row of tables.transactions) {
        if (row.linked_saving_goal_id === goal.id) Object.assign(row, { linked_saving_goal_id: null, saving_ref: goal.id })
      }
    }
    return { status: 'saved', transactions: moves, accounts: balances(tables), current: goal.current_amount }
  }
}

const LIVRET_ID = '99999999-2222-4222-8222-222222222222'
function withGoal(account: Parameters<typeof savingProcedures>[0] & { tables: Record<string, Row[]> }, target: number) {
  savingProcedures(account)
  const [current] = account.tables.accounts
  account.tables.accounts = [{ ...current, id: LIVRET_ID, name: 'Livret A', type: 'savings', balance: 300 }, current]
  const deadline = new Date()
  deadline.setDate(deadline.getDate() + 120)
  account.tables.saving_goals = [{
    id: '66666666-1111-4111-8111-111111111111', user_id: USER_ID, title: 'Voyage', emoji: '🏝️', target_amount: target,
    current_amount: 0, deadline: deadline.toLocaleDateString('sv'), created_at: new Date().toISOString(),
  }]
}
const expectNetWorth = async (page: Page, amount: RegExp) => {
  await page.goto('/patrimoine')
  await expect(page.locator('article, section, div').filter({ hasText: /^Patrimoine net/ }).filter({ hasText: amount }).first()).toBeVisible()
}

test('un livret ne passe pas sous zéro, et l’objectif supprimé rend son argent', async ({ page, account }) => {
  withGoal(account, 500)
  await expectNetWorth(page, /1\s300,00/)
  await page.goto('/objectifs')
  await expect(page.getByText('125,00 €').first()).toBeVisible()

  await page.getByRole('button', { name: 'Mettre de côté' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /Livret A/ }).click()
  await expect(dialog).toContainText(/Il y a 300,00\s€ sur Livret A : c’est le maximum/)
  await dialog.getByRole('button', { name: /^Mettre les 300,00/ }).click()
  await submit(page).click()
  await expect(dialog).toHaveCount(0)
  expect(account.rows('accounts')[0].balance).toBe(0)
  await expectNetWorth(page, /1\s300,00/)

  await page.goto('/objectifs')
  await page.getByRole('button', { name: 'Supprimer Voyage' }).click()
  await expect(dialog).toContainText(/300,00\s€ sur Livret A/)
  await expect(dialog.getByRole('radio', { name: /compte d’origine/ })).toBeChecked()
  await dialog.getByRole('button', { name: 'Supprimer l’objectif' }).click()
  await expect(dialog).toHaveCount(0)
  expect(account.rows('accounts').map((row) => row.balance)).toEqual([300, 1000])
  expect(account.rows('transactions').map((row) => `${row.type} ${row.amount} ${row.saving_ref ? 'relié' : ''}`)).toEqual(['expense 300 relié', 'income 300 relié'])
  await expectNetWorth(page, /1\s300,00/)
  await page.goto('/transactions')
  await expect(page.getByText('Retour d’épargne Voyage')).toBeVisible()
})

test('un découvert se confirme, et l’argent d’un objectif atteint s’utilise', async ({ page, account }) => {
  withGoal(account, 1200)
  await page.goto('/objectifs')
  await page.getByRole('button', { name: 'Mettre de côté' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /Compte courant/ }).click()
  await dialog.getByRole('button', { name: 'Tout compléter' }).click()
  await submit(page).click()
  await expect(page.getByRole('dialog').last()).toContainText(/Compte courant à découvert.*-200,00/s)
  // Échap ne ferme que la question, pas la saisie.
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(1)
  expect(account.rows('transactions')).toHaveLength(0)
  await submit(page).click()
  await page.getByRole('button', { name: 'Mettre de côté quand même' }).click()
  await expect(dialog).toHaveCount(0)
  expect(account.rows('accounts')[1].balance).toBe(-200)

  await page.getByRole('button', { name: 'Utiliser cet argent' }).click()
  await dialog.getByRole('radio', { name: /dépensé/ }).check()
  await dialog.getByRole('button', { name: 'Loisirs' }).click()
  await dialog.getByRole('button', { name: 'Noter l’achat' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mettre de côté' })).toBeVisible()
  expect(account.rows('accounts')[1].balance).toBe(-200)
  expect(account.rows('saving_goals')[0].current_amount).toBe(0)
  expect(account.rows('transactions').map((row) => `${row.type} ${row.category} ${row.amount}`)).toEqual([
    'expense savings 1200', 'income savings 1200', 'expense leisure 1200',
  ])
  await expectNetWorth(page, /100,00/)
})

test('mettre de côté n’est pas dépenser, et tous les écrans donnent le même résultat', async ({ page, account }) => {
  withGoal(account, 500)
  const date = new Date().toLocaleDateString('sv')
  account.rows('accounts')[1].balance = 1964.7
  account.rows('transactions').push(
    { id: crypto.randomUUID(), user_id: USER_ID, title: 'Salaire', amount: 2000, type: 'income', category: 'salary', account_id: ACCOUNT_ID, date, is_recurring: false },
    { id: crypto.randomUUID(), user_id: USER_ID, title: 'Courses', amount: 35.3, type: 'expense', category: 'groceries', account_id: ACCOUNT_ID, date, is_recurring: false },
  )
  account.rows('monthly_budgets').push({ id: 'savings', user_id: USER_ID, month: date.slice(0, 7), category: 'savings', limit_amount: 400 })

  await page.goto('/objectifs')
  await page.getByRole('button', { name: 'Mettre de côté' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /Compte courant/ }).click()
  await dialog.getByRole('button', { name: 'Tout compléter' }).click()
  await submit(page).click()
  await expect(dialog).toHaveCount(0)

  const main = page.locator('main')
  const tile = (title: RegExp) => page.locator('.pop-stat').filter({ hasText: title })
  await page.goto('/')
  await expect(tile(/^Dépenses du mois/)).toContainText(/35,30\s€/)
  await expect(main).toContainText(/Vous mettez de côté environ 98\s% de vos revenus/)
  await expect(main).toContainText(/Mis de côté.*?500,00\s€/s)

  await page.goto('/statistiques')
  await expect(tile(/^Taux d’épargne/)).toContainText(/98\s%/)
  await expect(tile(/^Solde du mois/)).toContainText(/1\s964,70\s€/)
  await expect(main).toContainText(/100\s% des dépenses du mois/)
  await expect(main).not.toContainText('535,30')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Relevé CSV' }).click()
  const chunks: Buffer[] = []
  for await (const chunk of await (await download).createReadStream()) chunks.push(chunk as Buffer)
  const csv = Buffer.concat(chunks).toString()
  expect(csv).toContain('Total;2000,00;35,30;500,00;1964,70')
  expect(csv).toContain('Taux d’épargne;98 %')

  await page.goto('/calendrier')
  await expect(tile(/^Dépenses/)).toContainText(/35,30\s€/)
  await expect(main).toContainText(/Mis de côté.*?500,00\s€/s)

  await page.goto('/transactions')
  await expect(tile(/^Dépenses/)).toContainText(/35,30\s€/)
  await page.getByLabel('Filtrer par type').selectOption('Mis de côté')
  await expect(main).toContainText(/1 résultat/)
  await expect(main).toContainText(/500,00\s€ mis de côté/)

  // Le budget Épargne suit le versement, sans être « dépassé ».
  await page.goto('/budgets')
  await expect(main).toContainText(/Vous avez mis de côté 100,00\s€ de plus que prévu/)
  await expect(main).not.toContainText(/Budget dépassé/)
})

test('sans revenu noté, mettre de côté n’est pas « dépenser plus que ses revenus »', async ({ page, account }) => {
  account.rows('transactions').push({
    id: crypto.randomUUID(), user_id: USER_ID, title: 'Vers mon livret', amount: 500, type: 'expense', category: 'savings', account_id: ACCOUNT_ID,
    date: new Date().toLocaleDateString('sv'), is_recurring: false,
  })
  await page.goto('/statistiques')
  await expect(page.locator('main')).toContainText(/Mis de côté.*?500,00\s€/s)
  await expect(page.locator('main')).toContainText('Aucun revenu noté ce mois-ci')
  await expect(page.locator('main')).not.toContainText('dépensé plus que vos revenus')
})

test('le compte proposé est un compte courant, jamais le livret créé en dernier', async ({ page, account }) => {
  withGoal(account, 500)
  const [livret, current] = account.tables.accounts
  const JOINT_ID = '99999999-3333-4333-8333-333333333333'
  account.tables.accounts = [livret, { ...current, id: JOINT_ID, name: 'Compte joint' }, current]
  account.tables.debts = [{
    id: '77777777-1111-4111-8111-111111111111', user_id: USER_ID, title: 'Prêt auto', emoji: '🚗', total_amount: 1000,
    remaining_amount: 1000, monthly_payment: 100, interest_rate: 0, created_at: new Date().toISOString(),
  }]
  account.tables.transactions = [
    { id: crypto.randomUUID(), user_id: USER_ID, title: 'Achat sur livret', amount: 5, type: 'expense', category: 'other', account_id: LIVRET_ID, date: '2026-01-03', is_recurring: false },
    { id: crypto.randomUUID(), user_id: USER_ID, title: 'Courses', amount: 45, type: 'expense', category: 'groceries', account_id: ACCOUNT_ID, date: '2026-01-02', is_recurring: false },
  ]
  const dialog = page.getByRole('dialog')
  const group = (name: string) => dialog.getByRole('group', { name, exact: true })
  const chosen = (name: string) => group(name).getByRole('button', { pressed: true })

  // Dépense : le dernier compte courant utilisé. Liste : les comptes courants d'abord.
  await page.goto('/transactions?action=new')
  await expect(chosen('Compte')).toHaveText(/Compte courant/)
  await expect(group('Compte').getByRole('button')).toHaveText([/Compte joint/, /Compte courant/, /Livret A/])

  // Virement : du compte courant vers le livret, et l'inverse si on part du livret.
  await dialog.getByRole('button', { name: 'Virement' }).click()
  await expect(chosen('Compte source')).toHaveText(/Compte joint/)
  await expect(chosen('Compte destination')).toHaveText(/Livret A/)
  await group('Compte source').getByRole('button', { name: /Livret A/ }).click()
  await expect(chosen('Compte destination')).toHaveText(/Compte joint/)

  // Le compte choisi à la main sert la fois suivante, sans recharger la page.
  await dialog.getByRole('button', { name: 'Dépense' }).click()
  await group('Compte').getByRole('button', { name: /Compte joint/ }).click()
  await dialog.getByLabel('Montant', { exact: true }).fill('12')
  await dialog.getByLabel('Titre').fill('Pain')
  await submit(page).click()
  await expect(dialog).toHaveCount(0)
  expect(account.rows('transactions').find((row) => row.title === 'Pain')).toMatchObject({ account_id: JOINT_ID })
  await page.getByRole('button', { name: 'Ajouter : ouvrir le menu' }).click()
  await page.getByRole('link', { name: /Nouvelle transaction/ }).click()
  await expect(chosen('Compte')).toHaveText(/Compte joint/)

  await page.goto('/recurrents?action=new')
  await expect(chosen('Compte')).toHaveText(/Compte joint/)
  await page.goto('/dettes')
  await page.getByRole('button', { name: 'Rembourser' }).click()
  await expect(chosen('Compte utilisé')).toHaveText(/Compte joint/)
  await page.goto('/objectifs')
  await page.getByRole('button', { name: 'Mettre de côté' }).click()
  await expect(chosen('Compte source')).toHaveText(/Compte joint/)
})

/** Répond à l'inscription et à la connexion, et garde ce qui a été envoyé. */
async function answerAuth(page: Page, account: { session: unknown }) {
  const sent: Record<string, unknown>[] = []
  await page.route(/\/auth\/v1\/(signup|token)/, async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown> | null
    const isSignUp = route.request().url().includes('/signup')
    if (isSignUp && body) sent.push(body)
    await route.fulfill({
      status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      // Inscription : l'adresse reste à confirmer, comme sur la vraie base.
      body: JSON.stringify(isSignUp ? { id: USER_ID, aud: 'authenticated', email: 'julie@exemple.fr', identities: [{ id: '1' }] } : account.session),
    })
  })
  return sent
}

test('aucun compte ne se crée sans accepter les conditions', async ({ page, account }) => {
  await page.addInitScript(() => window.localStorage.clear())
  const sent = await answerAuth(page, account)
  await page.goto('/auth?inscription')
  const terms = page.getByRole('checkbox', { name: /J’accepte les conditions d’utilisation et la politique de confidentialité/ })
  const create = page.locator('form button[type=submit]')
  for (const [name, href] of [['conditions d’utilisation', 'https://lescarnets.app/#cgu'], ['politique de confidentialité', 'https://lescarnets.app/#confidentialite']]) {
    const link = page.locator('form').getByRole('link', { name })
    await expect(link).toHaveAttribute('href', href)
    await expect(link).toHaveAttribute('target', '_blank')
  }
  await page.locator('input[type=email]').fill('julie@exemple.fr')
  const password = page.getByPlaceholder('Minimum 6 caractères')
  await password.fill('secret1')

  await expect(terms).not.toBeChecked()
  await expect(create).toBeDisabled()
  await password.press('Enter')
  // Même en forçant l'envoi du formulaire, rien ne part.
  await page.locator('form').evaluate((form) => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
  await expect(page.getByText(/^Acceptez les conditions d’utilisation/)).toBeVisible()
  expect(sent).toEqual([])

  await terms.check()
  await create.click()
  await expect(page.getByText(/^Compte créé/)).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(sent[0].data).toMatchObject({ terms_version: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
})

for (const width of [375, 1440]) {
  test(`une page réservée dit pourquoi, puis on y revient après connexion (${width} px)`, async ({ page, account }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.addInitScript(() => window.localStorage.clear())
    await answerAuth(page, account)
    await page.goto('/objectifs')
    await expect(page.getByRole('heading', { name: 'Créez votre carnet pour mettre de l’argent de côté' })).toBeVisible()
    const signUp = page.locator('main').getByRole('button', { name: 'Créer mon carnet' })
    const signIn = page.locator('main').getByRole('button', { name: 'J’ai déjà un compte' })
    await expect(signUp).toBeInViewport({ ratio: 1 })
    await expect(signIn).toBeInViewport({ ratio: 1 })
    const [a, b] = [await signUp.boundingBox(), await signIn.boundingBox()]
    expect([a?.width, a?.height]).toEqual([b?.width, b?.height])
    expect(await signUp.getAttribute('class')).toBe(await signIn.getAttribute('class'))

    await signUp.click()
    await expect(page.locator('input[autocomplete="new-password"]')).toBeVisible()
    await page.goto('/objectifs')
    await signIn.click()
    await page.locator('input[type=email]').fill('julie@exemple.fr')
    await page.locator('input[autocomplete="current-password"]').fill('secret1')
    await page.locator('form button[type=submit]').click()
    await expect(page).toHaveURL(/\/objectifs$/)
    await expect(page.getByRole('heading', { name: 'Créez votre carnet pour mettre de l’argent de côté' })).toHaveCount(0)
    await expect(page.locator('main h1:visible').first()).toBeVisible()
  })
}

test('le 31 décembre, le calendrier annonce janvier et nomme le remboursement', async ({ page, account }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 31, 12))
  const move = (title: string, amount: number, type: string, category: string) => ({
    id: crypto.randomUUID(), user_id: USER_ID, title, amount, type, category, account_id: ACCOUNT_ID, date: '2026-12-31', is_recurring: false,
  })
  account.tables.transactions = [move('Meuble', 500, 'expense', 'housing'), move('Courses', 45.3, 'expense', 'groceries'), move('Retour Zara', 10, 'income', 'shopping')]
  account.tables.recurring_payments = [{
    id: '55555555-1111-4111-8111-111111111111', user_id: USER_ID, account_id: ACCOUNT_ID, title: 'Loyer', amount: 650, category: 'housing',
    day_of_month: 1, is_active: true, type: 'expense', settled_until: '2026-12-30', created_at: new Date(2026, 11, 31, 10).toISOString(),
  }]
  await page.goto('/calendrier')
  const section = (title: string) => page.locator('section').filter({ has: page.getByRole('heading', { name: title }) }).last()
  await expect(section('Prochains mouvements').getByRole('article')).toHaveCount(1)
  await expect(section('Prochains mouvements')).toContainText('1er janvier · Charge fixe')
  await expect(page.getByRole('article').filter({ hasText: 'Retour Zara' })).toContainText('Remboursement')

  // Rien au 1er décembre : la charge n'existait pas.
  await page.getByRole('button', { name: /^1(\D|$)/ }).first().click()
  await expect(page.getByText('Rien de prévu')).toBeVisible()

  await page.goto('/statistiques')
  await expect(page.getByText('Plus grosse journée').locator('..')).toContainText('535,30')
})

test('une charge annuelle compte pour un douzième, et n’est prévue que son mois', async ({ page, account }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 10, 12))
  account.tables.recurring_payments = [{
    id: '55555555-1111-4111-8111-111111111111', user_id: USER_ID, account_id: ACCOUNT_ID, title: 'Loyer', amount: 600, category: 'housing',
    day_of_month: 5, is_active: true, type: 'expense', settled_until: '2026-12-31', frequency: 'monthly', first_due_date: null,
  }]
  await page.goto('/abonnements?action=new')
  const form = page.getByRole('dialog')
  await form.getByPlaceholder(/^Ex : Netflix/).fill('Assurance')
  await form.getByRole('button', { name: 'Annuelle', exact: true }).click()
  await form.getByLabel('Montant par an en euros').fill('480')
  await expect(form.getByText(/480,00\s€ par an, soit 40,00\s€ par mois/)).toBeVisible()
  await submit(page).click()
  await expect(form.getByText('Choisissez la date de la prochaine échéance.')).toBeVisible()
  await form.getByLabel('Prochaine échéance').fill('2027-01-05')
  await submit(page).click()
  await expect(form).toHaveCount(0)
  const saved = account.rows('recurring_payments').find((row) => row.title === 'Assurance')!
  expect(saved).toMatchObject({ amount: 480, frequency: 'yearly', first_due_date: '2027-01-05', day_of_month: 5 })
  Object.assign(saved, { settled_until: '2026-12-09' })

  const stat = (title: string) => page.getByText(title, { exact: true }).locator('../..')
  await expect(stat('Charges /mois')).toContainText('640,00')
  await expect(stat('Coût annuel')).toContainText(/7\s680,00/)

  // Décembre : rien à prélever. Janvier : le loyer et les 480 € entiers.
  await page.goto('/calendrier')
  await expect(stat('Charges fixes')).toContainText('600,00')
  await expect(page.getByRole('article').filter({ hasText: 'Assurance' })).toContainText('480,00')
  await page.getByRole('button', { name: /suivant/i }).first().click()
  await expect(stat('Charges fixes')).toContainText(/1\s080,00/)

  // 26 jours avant, première ouverture : Chloé la rappelle avec sa date, une seule fois.
  await page.addInitScript(() => window.localStorage.setItem('lescarnets-reminders', 'on'))
  const reminder = page.getByText(/^Assurance : 480,00\s€ prélevé dans \d+ jours, le 5 janvier$/)
  await page.goto('/')
  await expect(reminder).toBeVisible()
  await page.clock.setFixedTime(new Date(2026, 11, 11, 12))
  await page.reload()
  await expect(page.getByText('Charges fixes mensuelles')).toBeVisible()
  await page.waitForTimeout(1800)
  await expect(reminder).toHaveCount(0)
})

test('sans la colonne en base, une charge annuelle est refusée, jamais notée mensuelle', async ({ page, account }) => {
  await page.route('**/rest/v1/recurring_payments*', (route) =>
    route.request().method() === 'POST' && 'frequency' in route.request().postDataJSON()
      ? route.fulfill({ status: 400, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ code: 'PGRST204', message: "Could not find the 'first_due_date' column of 'recurring_payments' in the schema cache" }) })
      : route.fallback())
  await page.goto('/abonnements?action=new')
  const form = page.getByRole('dialog')
  await form.getByPlaceholder(/^Ex : Netflix/).fill('Assurance')
  await form.getByLabel('Montant mensuel en euros').fill('40')
  await form.getByRole('button', { name: 'Semestrielle', exact: true }).click()
  const next = new Date()
  next.setMonth(next.getMonth() + 2, 5)
  await form.getByLabel('Prochaine échéance').fill(next.toLocaleDateString('sv'))
  await submit(page).click()
  await expect(form.getByText(/Seules les charges mensuelles/)).toBeVisible()
  expect(account.rows('recurring_payments')).toHaveLength(0)
  await form.getByRole('button', { name: 'Mensuelle', exact: true }).click()
  await submit(page).click()
  await expect(form).toHaveCount(0)
  expect(account.rows('recurring_payments')).toMatchObject([{ title: 'Assurance', amount: 40 }])
})

test('le nom du carnet n’est jamais coupé, même avec le filtre « Titulaire »', async ({ page, account }) => {
  const [first] = account.rows('accounts')
  first.holder = 'Camille'
  account.rows('accounts').push({ ...first, id: '99999999-2222-4111-8111-111111111111', name: 'Livret', holder: 'Alexandre' })
  await page.goto('/comptes')
  const filter = page.getByLabel('Filtrer par titulaire').first()
  await expect(filter).toBeVisible()
  const name = page.locator('.pop-brand-name').first()
  for (const width of [375, 430, 470, 768, 1024, 1040, 1100, 1180, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(filter).toBeVisible()
    expect(await name.evaluate((node) => node.scrollWidth - node.clientWidth), `à ${width} px`).toBeLessThanOrEqual(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `à ${width} px`).toBeLessThanOrEqual(0)
  }
})
