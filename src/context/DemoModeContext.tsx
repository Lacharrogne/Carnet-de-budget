import { createContext, useContext, useState, type ReactNode } from 'react'

import { useAuth } from './useAuth'

/**
 * Mode démo : explorer le carnet de budget sans créer de compte.
 *
 * Avant, un visiteur arrivait sur un simple formulaire de connexion : rien à
 * voir avant de s'inscrire. Le budget est pourtant le carnet qu'on a le plus de
 * mal à « croire sur parole ». En mode démo, l'application complète s'ouvre sur
 * des données d'exemple ; toute tentative d'enregistrement invite à créer un
 * compte pour garder ses propres chiffres.
 *
 * Le choix est mémorisé pour l'onglet (sessionStorage) : un rechargement garde
 * la démo, fermer l'onglet la termine.
 */

const STORAGE_KEY = 'budget-demo-mode'

type DemoModeValue = {
  isDemo: boolean
  enterDemo: () => void
  exitDemo: () => void
}

const DemoModeContext = createContext<DemoModeValue>({
  isDemo: false,
  enterDemo: () => {},
  exitDemo: () => {},
})

function readStored(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [demoRequested, setDemoRequested] = useState(readStored)
  // Une personne connectée voit toujours ses vraies données.
  const isDemo = demoRequested && !user

  const enterDemo = () => {
    try {
      sessionStorage.setItem(STORAGE_KEY, '1')
    } catch {
      /* stockage indisponible : la démo vaut pour cette page seulement */
    }
    setDemoRequested(true)
  }

  // Quitter la démo, c'est vouloir créer son compte : on ouvre l'inscription.
  const exitDemo = () => {
    try {
      sessionStorage.removeItem(STORAGE_KEY)
      sessionStorage.setItem('budget-auth-intent', 'sign-up')
    } catch {
      /* rien à nettoyer */
    }
    setDemoRequested(false)
  }

  return (
    <DemoModeContext.Provider value={{ isDemo, enterDemo, exitDemo }}>
      {children}
    </DemoModeContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- le hook accompagne son fournisseur
export function useDemoMode() {
  return useContext(DemoModeContext)
}
