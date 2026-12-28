import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'

import { useBudgetData } from './context/useBudgetData'
import AppLayout from './components/layout/AppLayout'
import ErrorBoundary from './components/ErrorBoundary'
import { GERER_HUB, ANALYSE_HUB } from './data/sectionHubs'
import ScrollToTop from './components/layout/ScrollToTop'
import ModalAutoClose from './components/layout/ModalAutoClose'
import GuidedTour from './components/tour/GuidedTour'

// Chargement à la demande : chaque page est découpée dans son propre bundle,
// pour un premier affichage plus rapide.
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const AccountsPage = lazy(() => import('./pages/AccountsPage'))
const TransactionsPage = lazy(() => import('./pages/TransactionsPage'))
const BudgetsPage = lazy(() => import('./pages/BudgetsPage'))
const RecurringPaymentsPage = lazy(
  () => import('./pages/RecurringPaymentsPage'),
)
const DebtsPage = lazy(() => import('./pages/DebtsPage'))
const NetWorthPage = lazy(() => import('./pages/NetWorthPage'))
const InvestmentsPage = lazy(() => import('./pages/InvestmentsPage'))
const GoalsPage = lazy(() => import('./pages/GoalsPage'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))
const StatsPage = lazy(() => import('./pages/StatsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const FeedbackPage = lazy(() => import('./pages/FeedbackPage'))
const SectionHubPage = lazy(() => import('./pages/SectionHubPage'))

function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div
        className="h-10 w-10 animate-spin rounded-full border-4 border-stone-200 border-t-emerald-700"
        role="status"
        aria-label="Chargement de la page"
      />
    </div>
  )
}

/** Le compte n'a pas répondu : le dire, plutôt que montrer un carnet vide. */
function LoadFailed() {
  return (
    <section className="rounded-3xl bg-white p-8 text-center shadow-sm">
      <h1 className="text-2xl text-slate-950">Votre carnet n’a pas pu être ouvert</h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
        Vos données ne sont pas perdues, elles n’ont pas pu être lues. Vérifiez
        votre connexion, puis réessayez.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="pop-btn pop-btn-primary mt-5"
      >
        Réessayer
      </button>
    </section>
  )
}

export default function App() {
  const location = useLocation()
  const { isBudgetLoading, hasLoadFailed } = useBudgetData()

  return (
    <>
      <ModalAutoClose />
      <ScrollToTop />

      <AppLayout>
        <ErrorBoundary resetKey={location.pathname}>
          {/* Sans cette attente, un carnet rempli s'ouvrait sur « Créez votre premier compte ». */}
          {isBudgetLoading ? (hasLoadFailed ? <LoadFailed /> : <PageLoader />) : (
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/comptes" element={<AccountsPage />} />
                <Route path="/transactions" element={<TransactionsPage />} />
                <Route path="/budgets" element={<BudgetsPage />} />
                <Route path="/abonnements" element={<RecurringPaymentsPage />} />
                <Route path="/recurrents" element={<RecurringPaymentsPage />} />
                <Route path="/dettes" element={<DebtsPage />} />
                <Route path="/patrimoine" element={<NetWorthPage />} />
                <Route path="/investissements" element={<InvestmentsPage />} />
                <Route path="/objectifs" element={<GoalsPage />} />
                <Route path="/calendrier" element={<CalendarPage />} />
                <Route path="/statistiques" element={<StatsPage />} />
                <Route path="/stats" element={<StatsPage />} />
                <Route path="/reglages" element={<SettingsPage />} />
                <Route path="/avis" element={<FeedbackPage />} />
              <Route path="/gerer" element={<SectionHubPage hub={GERER_HUB} />} />
              <Route
                path="/analyse"
                element={<SectionHubPage hub={ANALYSE_HUB} />}
              />
                {/* Personne déjà connectée : inscription, ou lien d'invitation abîmé. */}
                <Route path="/auth" element={<Navigate to="/" replace />} />
                <Route path="/rejoindre/:code" element={<Navigate to="/" replace />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          )}
        </ErrorBoundary>
      </AppLayout>

      <GuidedTour />
    </>
  )
}
