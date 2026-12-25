import { Component, type ErrorInfo, type ReactNode } from 'react'

import { isNetworkDown } from '../lib/networkState'
import { isReloading, reloadIfOutdated } from '../lib/chunkReload'
import { reportError } from '../lib/errorReporting'

type ErrorBoundaryProps = {
  children: ReactNode
  /**
   * Quand cette valeur change (ex : le chemin de la page), on réinitialise
   * l'erreur pour laisser une nouvelle page s'afficher après une navigation.
   */
  resetKey?: string
}

type ErrorBoundaryState = {
  isMissingPage?: boolean
  hasError: boolean
}

/** Fichier de page pas gardé sur l'appareil, alors que le réseau manque. */
const isMissingPage = (error: unknown) =>
  isNetworkDown() && /import|module script/i.test(String((error as Error | null)?.message))

/**
 * Garde-fou global : si un composant plante au rendu, on affiche un écran
 * doux plutôt qu'une page blanche. L'erreur est loggée pour le suivi.
 */
export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    // Ici, avant que React n'écrive l'erreur en console (donc avant son signalement).
    reloadIfOutdated(error)
    return { hasError: true, isMissingPage: isMissingPage(error) }
  }

  componentDidUpdate(previousProps: ErrorBoundaryProps) {
    if (this.state.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erreur de rendu interceptée :', error, info)
    // Page jamais ouverte et réseau absent : ce n'est pas un plantage.
    if (isMissingPage(error)) return
    // Remonte l'erreur au compte technique : sans cela, un plantage chez
    // un utilisateur resterait invisible.
    reportError(error, 'Erreur de rendu')
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }
    // Nouvelle version en cours de chargement : pas d'écran d'erreur entre les deux.
    if (isReloading()) return null

    return (
      <section className="mx-auto mt-10 max-w-lg bg-white text-center rounded-3xl shadow-md p-6 md:p-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-3xl">
          💸
        </div>

        <h1 className="pop-title mt-5">
          {this.state.isMissingPage ? 'Page indisponible sans réseau' : 'Oups, un petit accroc'}
        </h1>

        <p className="mt-3 leading-7 text-slate-600">
          {this.state.isMissingPage
            ? 'Elle n’est pas encore gardée sur cet appareil. Elle s’ouvrira une fois le réseau revenu.'
            : "Cette page n'a pas pu s'afficher correctement. Pas de panique, vos données sont en sécurité. Rechargez la page ou revenez à l'accueil."}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="pop-btn pop-btn-primary"
          >
            Recharger la page
          </button>

          <a
            href="/"
            className="pop-btn pop-btn-secondary"
          >
            Retour à l'accueil
          </a>
        </div>
      </section>
    )
  }
}
