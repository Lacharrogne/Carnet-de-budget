import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'

import AppLayout from './components/layout/AppLayout'
import ErrorBoundary from './components/ErrorBoundary'
import { GERER_HUB, ANALYSE_HUB } from './data/sectionHubs'
import ScrollToTop from './components/layout/ScrollToTop'
import ModalAutoClose from './components/layout/ModalAutoClose'
import GuidedTour from './components/tour/GuidedTour'

// Chargement à la demande : chaque page est découpée dans son propre bundle,
// pour un premier affichage plus rapide.
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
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

export default function App() {
  const location = useLocation()

  return (
    <>
      <ModalAutoClose />
      <ScrollToTop />

      <AppLayout>
        <ErrorBoundary resetKey={location.pathname}>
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
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </AppLayout>

      <GuidedTour />
    </>
  )
}
