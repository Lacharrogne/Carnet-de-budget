import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'

import { PlusIcon } from '../ui/NavDrawer'

type QuickAddMenuProps = {
  variant?: 'header' | 'bottom'
}

type QuickAction = {
  label: string
  description: string
  href: string
  emoji: string
}

const quickActions: QuickAction[] = [
  {
    label: 'Nouvelle transaction',
    description: 'Ajouter une dépense, un revenu ou un virement.',
    href: '/transactions?action=new',
    emoji: '🧾',
  },
  {
    label: 'Nouvel abonnement',
    description: 'Ajouter un loyer, abonnement ou prélèvement mensuel.',
    href: '/abonnements?action=new',
    emoji: '🔁',
  },
  {
    label: 'Nouvelle dette',
    description: 'Ajouter un crédit ou un remboursement à suivre.',
    href: '/dettes?action=new',
    emoji: '📉',
  },
  {
    label: 'Nouvel investissement',
    description: 'Ajouter un ETF, une action, une crypto ou un placement.',
    href: '/investissements?action=new',
    emoji: '📈',
  },
  {
    label: 'Nouvel objectif',
    description: 'Créer un projet d’épargne ou une nouvelle cible.',
    href: '/objectifs?action=new',
    emoji: '🎯',
  },
  {
    label: 'Nouveau budget',
    description: 'Créer ou ajuster une limite mensuelle par catégorie.',
    href: '/budgets?action=new',
    emoji: '🐷',
  },
  {
    label: 'Voir le calendrier',
    description: 'Consulter les paiements à venir dans le mois.',
    href: '/calendrier',
    emoji: '🗓️',
  },
  {
    label: 'Voir l’analyse',
    description: 'Comprendre les dépenses, revenus, alertes et tendances.',
    href: '/statistiques',
    emoji: '📊',
  },
]

function getRecommendedAction(pathname: string) {
  if (pathname.startsWith('/transactions')) {
    return 'Nouvelle transaction'
  }

  if (pathname.startsWith('/abonnements') || pathname.startsWith('/recurrents')) {
    return 'Nouvel abonnement'
  }

  if (pathname.startsWith('/dettes')) {
    return 'Nouvelle dette'
  }

  if (pathname.startsWith('/investissements')) {
    return 'Nouvel investissement'
  }

  if (pathname.startsWith('/objectifs')) {
    return 'Nouvel objectif'
  }

  if (pathname.startsWith('/budgets')) {
    return 'Nouveau budget'
  }

  if (pathname.startsWith('/calendrier')) {
    return 'Voir le calendrier'
  }

  if (pathname.startsWith('/statistiques') || pathname.startsWith('/stats')) {
    return 'Voir l’analyse'
  }

  return 'Nouvelle transaction'
}

export default function QuickAddMenu({ variant = 'header' }: QuickAddMenuProps) {
  const [isOpen, setIsOpen] = useState(false)

  // Échap referme le menu d'ajout.
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen])
  const location = useLocation()
  const recommendedAction = getRecommendedAction(location.pathname)
  const isBottomVariant = variant === 'bottom'

  return (
    <div className={isBottomVariant ? 'flex min-w-0 flex-1' : 'relative'}>
      <button
        type="button"
        data-burst="🪙,💚"
        data-burst-count="8"
        onClick={() => setIsOpen((currentValue) => !currentValue)}
        className={isBottomVariant ? 'pop-tab' : 'pop-btn pop-btn-primary lg:max-xl:px-3'}
        aria-label="Ajouter : ouvrir le menu"
        aria-expanded={isOpen}
      >
        {isBottomVariant ? (
          <>
            <span className="pop-tab-add">
              <PlusIcon className="h-6 w-6" />
            </span>
            <span>Ajouter</span>
          </>
        ) : (
          <>
            <PlusIcon />
            Ajouter
          </>
        )}
      </button>

      {isOpen && (
        <>
          <button
            type="button"
            aria-label="Fermer le menu d’ajout"
            onClick={() => setIsOpen(false)}
            className={`fixed inset-0 z-40 cursor-default ${isBottomVariant ? 'bg-slate-950/40' : ''}`}
          />

          <div
            className={`pop-menu z-50 overflow-y-auto ${
              isBottomVariant
                ? 'fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] mx-auto max-h-[70dvh] max-w-md'
                : 'absolute right-0 top-full mt-3 max-h-[75dvh] w-[21rem]'
            }`}
          >
            <p className="pop-menu-label">Que souhaitez-vous ajouter&nbsp;?</p>

            <div className="grid grid-cols-1 gap-1">
              {quickActions.map((action) => (
                <Link
                  key={action.label}
                  to={action.href}
                  onClick={() => setIsOpen(false)}
                  className={`pop-menu-item ${action.label === recommendedAction ? 'is-active' : ''}`}
                >
                  <span className="pop-menu-icon">{action.emoji}</span>
                  <span className="min-w-0">
                    <span className="block truncate">{action.label}</span>
                    <span className="pop-menu-hint">{action.description}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
