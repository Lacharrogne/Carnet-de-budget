import { mipopFiles } from './mipops'
import { isNetworkDown } from './networkState'

/** Garde les pages du carnet sur l'appareil, pour les ouvrir sans réseau. */
const PAGES = [
  () => import('../pages/DashboardPage'),
  () => import('../pages/TransactionsPage'),
  () => import('../pages/AccountsPage'),
  () => import('../pages/BudgetsPage'),
  () => import('../pages/CalendarPage'),
  () => import('../pages/StatsPage'),
  () => import('../pages/GoalsPage'),
  () => import('../pages/SectionHubPage'),
  () => import('../pages/RecurringPaymentsPage'),
  () => import('../pages/DebtsPage'),
  () => import('../pages/NetWorthPage'),
  () => import('../pages/InvestmentsPage'),
  () => import('../pages/SettingsPage'),
]
const KEPT_FILES = /\/assets\/|\.(woff2|webp|png|svg)$/

export async function prepareOffline(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || isNetworkDown()) return
  try {
    await navigator.serviceWorker.ready
    for (const page of PAGES) await page()
    // Les fichiers chargés avant que le service worker prenne la main n'y sont pas encore.
    const files = new Set(
      performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((url) => url.startsWith(window.location.origin) && KEPT_FILES.test(url)),
    )
    // Écrans vides : leurs dessins ne sont pas encore passés à l'écran.
    for (const file of mipopFiles()) files.add(new URL(file, window.location.origin).href)
    for (const url of files) if (!(await caches.match(url))) await fetch(url)
  } catch {
    // Réseau coupé en route : on recommencera à la prochaine ouverture.
  }
}
