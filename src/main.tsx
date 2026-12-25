import './lib/installPrompt'
import './lib/errorReporting'
import { installPlayful } from './lib/playful'
import CelebrationHost from './components/playful/CelebrationHost'
import { initCursor } from './lib/cursorPreference'
import './lib/pendingInvite'
import { StrictMode } from 'react'
import { keepPush } from './lib/push'
import { readStoredUser, supabase } from './lib/supabaseClient'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'

import { prepareOffline } from './lib/offlineReady'
import App from './App'
import AuthGate from './components/auth/AuthGate'
import TrialGate from './components/auth/TrialGate'
import { AuthProvider } from './context/AuthContext'
import { BudgetProvider } from './context/BudgetContext'
import { BudgetSpaceProvider } from './context/BudgetSpaceContext'
import { DemoModeProvider } from './context/DemoModeContext'
import { SelectedMonthProvider } from './context/SelectedMonthContext'
import { HolderFilterProvider } from './context/HolderFilterContext'
import { TourProvider } from './context/TourContext'
import './index.css'

// Animations ludiques : explosions d'emoji déclaratives (data-burst).
installPlayful()
// Curseur signature (ou curseur système selon la préférence enregistrée).
initCursor()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <DemoModeProvider>
        <AuthGate>
          <TrialGate>
            <BudgetSpaceProvider>
              <BudgetProvider>
                <SelectedMonthProvider>
                  <HolderFilterProvider>
                    <TourProvider>
                      <App />
                      <CelebrationHost />
                    </TourProvider>
                  </HolderFilterProvider>
                </SelectedMonthProvider>
              </BudgetProvider>
            </BudgetSpaceProvider>
          </TrialGate>
        </AuthGate>
        </DemoModeProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)

// PWA : enregistrement du service worker (uniquement en production).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Au calme, une fois la page affichée.
    window.setTimeout(() => void prepareOffline(), 3000)
    window.setTimeout(
      () => void keepPush(supabase, 'budget', readStoredUser()?.id ?? null),
      4000,
    )
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      // Refusé par le navigateur (navigation privée, robot, extension) : le site marche sans.
      console.warn('Échec de l’enregistrement du service worker :', error)
    })
  })
}