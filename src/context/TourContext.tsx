import { useMemo, useState, type ReactNode } from 'react'

import { tourSteps } from '../data/tourSteps'
import { useBudgetData } from './useBudgetData'
import { useDemoMode } from './DemoModeContext'
import { TourContext, type TourContextValue } from './TourContextDefinition'

const TOUR_DONE_KEY = 'cb-tour-done'

function hasFinishedTour() {
  try {
    return window.localStorage.getItem(TOUR_DONE_KEY) === '1'
  } catch {
    return false
  }
}

function markTourDone() {
  try {
    window.localStorage.setItem(TOUR_DONE_KEY, '1')
  } catch {
    // localStorage indisponible : on ignore.
  }
}

function arrivedOnHome() {
  try {
    return window.location.pathname === '/' && !window.location.search
  } catch {
    return false
  }
}

export function TourProvider({ children }: { children: ReactNode }) {
  // Lancement automatique au tout premier passage (puis « fait » mémorisé),
  // seulement si l'on arrive sur l'accueil : la visite navigue de page en page
  // et ferait perdre un lien précis (ex. « Ajouter au budget » depuis les
  // recettes, `/transactions?action=new&…`). Elle reste disponible plus tard.
  const [isAutomatic, setIsAutomatic] = useState(() => !hasFinishedTour() && arrivedOnHome())
  const [isAsked, setIsAsked] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)

  // Un nouvel appareil n'est pas un nouvel utilisateur : avec des comptes déjà
  // créés, la visite ne s'ouvre pas d'elle-même.
  const { accounts, isBudgetLoading } = useBudgetData()
  const { isDemo } = useDemoMode()
  const isActive =
    isAsked || (isAutomatic && !isBudgetLoading && (isDemo || accounts.length === 0))

  const value = useMemo<TourContextValue>(() => {
    function stop() {
      setIsAutomatic(false)
      setIsAsked(false)
      markTourDone()
    }

    return {
      isActive,
      stepIndex,
      stepCount: tourSteps.length,
      start: () => {
        setStepIndex(0)
        setIsAsked(true)
      },
      stop,
      next: () => {
        setStepIndex((current) => {
          if (current >= tourSteps.length - 1) {
            stop()
            return current
          }

          return current + 1
        })
      },
      previous: () => {
        setStepIndex((current) => Math.max(0, current - 1))
      },
    }
  }, [isActive, stepIndex])

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>
}
