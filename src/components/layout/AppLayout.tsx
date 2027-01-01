import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { Search } from 'lucide-react'

import { useDemoMode } from '../../context/DemoModeContext'
import { useAuth } from '../../context/useAuth'
import { useTour } from '../../context/useTour'
import { SUBSCRIPTION_HUB_URL, VITRINE_URL } from '../../config/subscription'
import DemoBanner from '../auth/DemoBanner'
import HolderSwitcher from './HolderSwitcher'
import QuickAddMenu from './QuickAddMenu'
import Footer from './Footer'
import BrandLogo from './BrandLogo'
import BottomNav from './BottomNav'
import NavDrawer, { MenuIcon, SuiteIcon } from '../ui/NavDrawer'
import PopDropdown, { Chevron } from '../ui/PopDropdown'
import GlobalSearch from '../search/GlobalSearch'
import InstallPrompt from '../InstallPrompt'
import SharedBudgetBar from './SharedBudgetBar'
import BudgetErrorBanner from '../ui/BudgetErrorBanner'
import { useBudgetData } from '../../context/useBudgetData'
import OfflineNotice from './OfflineNotice'
import TrialBanner from '../subscription/TrialBanner'

type AppLayoutProps = {
  children: ReactNode
}

type NavItem = {
  label: string
  path: string
  emoji: string
}

// Toutes les sections du carnet.
const ITEMS: Record<string, NavItem> = {
  '/': {
    label: 'Accueil',
    path: '/',
    emoji: '🏠',
  },
  '/comptes': {
    label: 'Comptes',
    path: '/comptes',
    emoji: '💳',
  },
  '/transactions': {
    label: 'Transactions',
    path: '/transactions',
    emoji: '🧾',
  },
  '/abonnements': {
    label: 'Abonnements',
    path: '/abonnements',
    emoji: '🔁',
  },
  '/budgets': {
    label: 'Budgets',
    path: '/budgets',
    emoji: '🐷',
  },
  '/objectifs': {
    label: 'Objectifs',
    path: '/objectifs',
    emoji: '🎯',
  },
  '/dettes': {
    label: 'Dettes',
    path: '/dettes',
    emoji: '📉',
  },
  '/investissements': {
    label: 'Investissements',
    path: '/investissements',
    emoji: '📈',
  },
  '/patrimoine': {
    label: 'Patrimoine',
    path: '/patrimoine',
    emoji: '🏛️',
  },
  '/calendrier': {
    label: 'Calendrier',
    path: '/calendrier',
    emoji: '🗓️',
  },
  '/statistiques': {
    label: 'Analyse',
    path: '/statistiques',
    emoji: '📊',
  },
}

// Pastilles directes (les 2 sections les plus utilisées).
const PRIMARY: NavItem[] = [ITEMS['/'], ITEMS['/transactions']]

// Menus déroulants (façon « Outils » de Recettes/Sport).
const MENUS: {
  label: string
  hubPath: string
  subtitle: string
  items: NavItem[]
}[] = [
  {
    label: 'Gérer',
    hubPath: '/gerer',
    subtitle: 'Comptes, charges, budgets et objectifs',
    items: [
      ITEMS['/comptes'],
      ITEMS['/abonnements'],
      ITEMS['/budgets'],
      ITEMS['/objectifs'],
      ITEMS['/dettes'],
    ],
  },
  {
    // Libellé court : l'en-tête doit tenir sur une ligne, même sur un
    // écran d'ordinateur portable.
    label: 'Analyse',
    hubPath: '/analyse',
    subtitle: 'Placements, bilan et statistiques',
    items: [
      ITEMS['/investissements'],
      ITEMS['/patrimoine'],
      ITEMS['/statistiques'],
      ITEMS['/calendrier'],
    ],
  },
]

// Groupes pour le tiroir mobile (4 familles).
const MOBILE_GROUPS: { label: string | null; items: NavItem[] }[] = [
  { label: null, items: [ITEMS['/']] },
  {
    label: 'Au quotidien',
    items: [ITEMS['/comptes'], ITEMS['/transactions'], ITEMS['/abonnements']],
  },
  {
    label: 'Mes objectifs',
    items: [ITEMS['/budgets'], ITEMS['/objectifs'], ITEMS['/dettes']],
  },
  {
    label: 'Mon patrimoine',
    items: [ITEMS['/investissements'], ITEMS['/patrimoine']],
  },
  {
    label: 'Analyses',
    items: [ITEMS['/calendrier'], ITEMS['/statistiques']],
  },
]

function menuItemClass({ isActive }: { isActive: boolean }) {
  return `pop-menu-item ${isActive ? 'is-active' : ''}`
}

function MenuRow({ item, onClick }: { item: NavItem; onClick?: () => void }) {
  return (
    <NavLink to={item.path} end={item.path === '/'} onClick={onClick} className={menuItemClass}>
      <span className="pop-menu-icon">{item.emoji}</span>
      <span className="truncate">{item.label}</span>
    </NavLink>
  )
}

export default function AppLayout({ children }: AppLayoutProps) {
  const { budgetError, clearBudgetError } = useBudgetData()
  const { user, signOut } = useAuth()
  const { start: startTour } = useTour()
  const location = useLocation()
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)

  const closeMenu = useCallback(() => setIsMobileNavOpen(false), [])
  const [isSearchOpen, setIsSearchOpen] = useState(false)

  // Raccourci clavier ⌘K / Ctrl+K pour ouvrir la recherche.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setIsSearchOpen(true)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Carnet d'exemple : pas de compte, donc ni abonnement ni déconnexion au menu.
  const { isDemo, exitDemo } = useDemoMode()

  async function handleSignOut() {
    await signOut()
  }

  const brand = (
    <Link to="/" onClick={closeMenu} className="pop-brand">
      <BrandLogo className="pop-brand-logo" fallbackTextClassName="rounded-2xl text-base" />
      <span className="min-w-0">
        <span className="pop-brand-name block">
          <span className="hidden min-[460px]:inline">Carnet de budget</span>
          <span className="min-[460px]:hidden">Budget</span>
        </span>
        <span className="pop-brand-tagline hidden sm:block">Votre argent, au clair</span>
      </span>
    </Link>
  )

  const accountItems = (
    <>
      <Link to="/reglages" onClick={closeMenu} className="pop-menu-item">
        <span className="pop-menu-icon">⚙️</span>
        Réglages
      </Link>
      <button
        type="button"
        onClick={() => {
          closeMenu()
          startTour()
        }}
        className="pop-menu-item"
      >
        <span className="pop-menu-icon">🧭</span>
        Visite guidée
      </button>
      {isDemo ? (
        <button
          type="button"
          onClick={() => {
            closeMenu()
            exitDemo()
          }}
          className="pop-menu-item"
        >
          <span className="pop-menu-icon">🐷</span>
          Créer mon compte
        </button>
      ) : (
        <>
          <a
            href={SUBSCRIPTION_HUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={closeMenu}
            className="pop-menu-item"
          >
            <span className="pop-menu-icon">💎</span>
            <span className="min-w-0">
              <span className="block">Mon abonnement</span>
              <span className="pop-menu-hint">S’abonner ou gérer sur Les Carnets</span>
            </span>
          </a>
          <button
            type="button"
            onClick={() => {
              closeMenu()
              void handleSignOut()
            }}
            className="pop-menu-item is-danger"
          >
            <span className="pop-menu-icon">🚪</span>
            Déconnexion
          </button>
        </>
      )}
    </>
  )

  const email = user?.email ?? (isDemo ? 'Carnet d’exemple' : 'Utilisateur')
  const avatar = <span className="pop-avatar">{email.charAt(0).toUpperCase()}</span>

  return (
    <div className="min-h-screen text-slate-900">
      <header className="pop-header">
        <div className="pop-header-row">
          {brand}

          <nav className="pop-nav hidden lg:flex" aria-label="Navigation principale">
            {PRIMARY.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) => `pop-nav-item lg:max-xl:px-2 ${isActive ? 'is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}

            {MENUS.map((menu) => {
              const isActive =
                menu.items.some((item) => item.path === location.pathname) ||
                location.pathname === menu.hubPath

              return (
                <PopDropdown
                  key={menu.label}
                  trigger={(isOpen) => (
                    <Link
                      to={menu.hubPath}
                      aria-expanded={isOpen}
                      className={`pop-nav-item lg:max-xl:px-2 ${isActive ? 'is-active' : ''} ${isOpen ? 'is-open' : ''}`}
                    >
                      {menu.label}
                      <Chevron />
                    </Link>
                  )}
                >
                  <p className="pop-menu-label">{menu.subtitle}</p>
                  <Link to={menu.hubPath} className="pop-menu-overview mb-1">
                    Vue d’ensemble
                    <span aria-hidden="true">→</span>
                  </Link>
                  <div className="grid grid-cols-1 gap-1">
                    {menu.items.map((item) => (
                      <MenuRow key={item.path} item={item} />
                    ))}
                  </div>
                </PopDropdown>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="pop-icon-button"
              aria-label="Rechercher"
              title="Rechercher (⌘K)"
            >
              <Search className="h-5 w-5" />
            </button>

            <HolderSwitcher />

            <div className="hidden lg:block">
              <QuickAddMenu />
            </div>

            <a
              href={VITRINE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="pop-icon-button hidden lg:inline-flex"
              title="Découvrir toute la suite Les Carnets"
              aria-label="Les Carnets"
            >
              <SuiteIcon />
            </a>

            <div className="hidden lg:block">
              <PopDropdown
                align="right"
                trigger={(isOpen) => (
                  <button
                    type="button"
                    aria-label="Mon compte"
                    aria-expanded={isOpen}
                    className={`pop-icon-button pl-1.5 pr-3 ${isOpen ? 'is-open' : ''}`}
                  >
                    {avatar}
                    <Chevron />
                  </button>
                )}
              >
                <div className="pop-menu-account">
                  {avatar}
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold">Mon compte</p>
                    <p className="pop-menu-hint">{email}</p>
                  </div>
                </div>
                <div className="mt-1 grid grid-cols-1 gap-1">{accountItems}</div>
              </PopDropdown>
            </div>

            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              className="pop-icon-button lg:hidden"
              aria-label="Ouvrir le menu"
              aria-expanded={isMobileNavOpen}
            >
              <MenuIcon />
            </button>
          </div>
        </div>
      </header>

      <DemoBanner />

      <main className="mx-auto max-w-6xl px-4 py-6 md:px-8">
        <TrialBanner />
        <SharedBudgetBar />
        <OfflineNotice />
        {budgetError && (
          <div className="mb-6">
            <BudgetErrorBanner message={budgetError} onClose={clearBudgetError} />
          </div>
        )}
        {children}
      </main>

      <Footer />

      <BottomNav />

      {isMobileNavOpen && (
        <NavDrawer onClose={closeMenu} brand={brand}>
          <nav className="mt-4 grid grid-cols-1 gap-1" aria-label="Menu">
            {MOBILE_GROUPS.map((group) => (
              <Fragment key={group.label ?? 'main'}>
                {group.label && (
                  <p className="pop-menu-label mt-3">{group.label}</p>
                )}
                {group.items.map((item) => (
                  <MenuRow key={item.path} item={item} onClick={closeMenu} />
                ))}
              </Fragment>
            ))}

            <p className="pop-menu-label mt-3">Mon espace</p>
            {accountItems}
          </nav>

          <a
            href={VITRINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={closeMenu}
            className="pop-btn pop-btn-secondary mt-4 shrink-0"
          >
            <SuiteIcon />
            Les Carnets
          </a>
        </NavDrawer>
      )}

      {isSearchOpen && <GlobalSearch onClose={() => setIsSearchOpen(false)} />}

      <InstallPrompt />
    </div>
  )
}
