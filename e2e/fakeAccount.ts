import { expect, test as base, type Page, type Route } from '@playwright/test'

/**
 * Compte d'essai : une base en mémoire répond à la place de Supabase, aucune
 * donnée réelle n'est touchée. Fichier identique dans les 3 carnets.
 *
 * Elle imite ce que les carnets demandent (lire, ajouter, changer, effacer),
 * pas les règles de la vraie base : droits et fonctions SQL ne sont pas testés ici.
 */
export type Row = Record<string, unknown>
type Procedure = (params: Row, tables: Record<string, Row[]>) => unknown

export const USER_ID = '11111111-1111-4111-8111-111111111111'
const HOST = 'https://demo.supabase.co'
const HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
}

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

function createSession() {
  const user = {
    id: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'essai@exemple.fr',
    user_metadata: {},
    app_metadata: {},
    // Compte récent : l'essai gratuit est en cours.
    created_at: new Date().toISOString(),
  }
  const expiresAt = Math.floor(Date.now() / 1000) + 36_000
  const claims = { sub: USER_ID, exp: expiresAt, role: 'authenticated' }
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}.x`,
    refresh_token: 'r',
    token_type: 'bearer',
    expires_in: 36_000,
    expires_at: expiresAt,
    user,
  }
}

const COMPARE: Record<string, (value: string, wanted: string) => boolean> = {
  eq: (value, wanted) => value === wanted,
  neq: (value, wanted) => value !== wanted,
  lt: (value, wanted) => value < wanted,
  lte: (value, wanted) => value <= wanted,
  gt: (value, wanted) => value > wanted,
  gte: (value, wanted) => value >= wanted,
  in: (value, wanted) =>
    wanted
      .slice(1, -1)
      .split(',')
      .map((item) => item.replace(/^"|"$/g, ''))
      .includes(value),
}

function matches(row: Row, params: URLSearchParams): boolean {
  return [...params].every(([column, filter]) => {
    const [, operator, wanted] = /^(\w+)\.(.*)$/s.exec(filter) ?? []
    const compare = COMPARE[operator]
    return !compare || !(column in row) || compare(String(row[column]), wanted)
  })
}

export class FakeAccount {
  tables: Record<string, Row[]> = {}
  procedures: Record<string, Procedure> = {}
  readonly session = createSession()
  isOffline = false
  private nextId = 1000
  private lostReplies = new Set<string>()

  rows(table: string): Row[] {
    return (this.tables[table] ??= [])
  }

  /** La prochaine écriture est faite, mais sa réponse se perd en route. */
  loseNextReply(target: string) {
    this.lostReplies.add(target)
  }

  async answer(route: Route) {
    if (this.isOffline) return route.abort('internetdisconnected')
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const target = url.pathname.split('/').pop() ?? ''
    const reply = (body: unknown, status = 200) =>
      method !== 'GET' && this.lostReplies.delete(target)
        ? route.abort('connectionreset')
        : route.fulfill({
            status,
            contentType: 'application/json',
            headers: HEADERS,
            body: JSON.stringify(body),
          })

    if (method === 'OPTIONS') return route.fulfill({ status: 200, headers: HEADERS })
    if (url.pathname.includes('/auth/')) return reply(this.session.user)
    if (url.pathname.includes('/rpc/')) {
      const procedure = this.procedures[target]
      return procedure
        ? reply(procedure(request.postDataJSON() as Row, this.tables))
        : reply({ code: 'PGRST202', message: 'Fonction absente' }, 404)
    }
    if (!url.pathname.includes('/rest/')) return reply({}, 404)

    const wantsOne = (request.headers().accept ?? '').includes('object')
    const send = (rows: Row[], status = 200) => reply(wantsOne ? (rows[0] ?? null) : rows, status)
    const rows = this.rows(target)
    const selected = rows.filter((row) => matches(row, url.searchParams))

    // `HEAD` : une simple demande de nombre de lignes.
    if (method === 'GET' || method === 'HEAD') {
      const from = Number(url.searchParams.get('offset') ?? 0)
      const size = Number(url.searchParams.get('limit') ?? 1000)
      return send(selected.slice(from, from + size))
    }
    if (method === 'DELETE') {
      this.tables[target] = rows.filter((row) => !selected.includes(row))
      return send(selected)
    }
    if (method === 'PATCH') {
      for (const row of selected) Object.assign(row, request.postDataJSON())
      return send(selected)
    }

    const isUpsert = (request.headers().prefer ?? '').includes('merge-duplicates')
    const key = (url.searchParams.get('on_conflict') ?? 'id').split(',')
    const written: Row[] = []
    for (const item of [request.postDataJSON() as Row | Row[]].flat()) {
      const known = rows.find((row) => key.every((name) => name in item && row[name] === item[name]))
      if (known && !isUpsert) return reply({ code: '23505', message: 'Doublon' }, 409)
      if (known) Object.assign(known, item)
      else rows.push({ id: this.nextId++, created_at: new Date().toISOString(), ...item })
      written.push(known ?? rows[rows.length - 1])
    }
    return send(written, 201)
  }
}

/** Attend que le carnet soit gardé sur l'appareil : cette page, et tous les fichiers chargés. */
export async function waitForOfflineCopy(page: Page, pageName: string) {
  const countMissing = () =>
    page.evaluate(async (name) => {
      const files = performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((url) => url.startsWith(`${window.location.origin}/assets/`))
      if (!files.some((url) => url.includes(`/${name}-`))) return -1
      const kept = await Promise.all(files.map((url) => caches.match(url)))
      return kept.filter((file) => !file).length
    }, pageName)
  await expect.poll(countMissing, { message: 'fichiers pas encore gardés', timeout: 20_000 }).toBe(0)
}

/** Coupe ou rend le réseau, comme en entrant dans un magasin ou une salle. */
export async function setOffline(page: Page, account: FakeAccount, isOffline: boolean) {
  account.isOffline = isOffline
  await page.context().setOffline(isOffline)
}

/** La page demandée s'est affichée, sans débordement sur le côté. */
export async function expectPageOk(page: Page, path: string) {
  await page.goto(path)
  const title = page.locator('h1').filter({ visible: true }).first()
  await expect(title, `titre de ${path}`).toBeVisible()
  expect(new URL(page.url()).pathname, 'adresse gardée').toBe(path)
  const width = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(width, `largeur de ${path}`).toBeLessThanOrEqual(390)
}

/** Parcourt une fenêtre au clavier : nom lu, focus sur le bouton prudent, Tab enfermé. */
export async function expectKeyboardDialog(page: Page, name: string | RegExp, firstFocus: string) {
  const dialog = page.getByRole('dialog', { name })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: firstFocus, exact: true }).first()).toBeFocused()
  for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key)
    const isInside = await dialog.evaluate((node) => node !== document.activeElement && node.contains(document.activeElement))
    expect(isInside, `focus dans la fenêtre après ${key}`).toBe(true)
  }
  return dialog
}

export const test = base.extend<{ account: FakeAccount }>({
  account: [
    async ({ context, page }, provide) => {
      const account = new FakeAccount()
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      // Une page plantée montre l'écran de secours sans déclencher `pageerror`.
      page.on('console', (message) => {
        // Un fichier de page absent est géré par `chunkReload` et l'écran sans réseau.
        if (/dynamically imported module/.test(message.text())) return
        if (/^(TypeError|ReferenceError|RangeError|Error:)/.test(message.text())) {
          errors.push(message.text().split('\n')[0])
        }
      })
      await context.route(`${HOST}/**`, (route) => account.answer(route))
      // Mesure d'audience : absente du site d'essai.
      await context.route('**/_vercel/**', (route) =>
        route.fulfill({ contentType: 'text/javascript', body: '' }),
      )
      await context.addInitScript((session) => {
        window.localStorage.setItem('sb-demo-auth-token', session)
        // Fenêtres d'accueil : elles couvriraient l'écran.
        window.localStorage.setItem('lescarnets-reminders', 'off')
        window.localStorage.setItem('cb-tour-done', '1')
      }, JSON.stringify(account.session))
      await provide(account)
      expect(errors, 'erreurs dans la page').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
