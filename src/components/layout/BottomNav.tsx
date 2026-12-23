import { NavLink } from 'react-router'

import QuickAddMenu from './QuickAddMenu'

const LEFT_TABS = [
  { to: '/', emoji: '🏠', label: 'Accueil' },
  { to: '/transactions', emoji: '🧾', label: 'Transactions' },
]

const RIGHT_TABS = [
  { to: '/budgets', emoji: '🐷', label: 'Budgets' },
  { to: '/comptes', emoji: '💳', label: 'Comptes' },
]

function Tab({ to, emoji, label }: { to: string; emoji: string; label: string }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) => `pop-tab ${isActive ? 'is-active' : ''}`}
    >
      <span className="pop-tab-icon">{emoji}</span>
      <span>{label}</span>
    </NavLink>
  )
}

/** Barre du bas sur mobile, la même que dans les autres carnets. */
export default function BottomNav() {
  return (
    <>
      <div className="h-[calc(env(safe-area-inset-bottom)+4.5rem)] lg:hidden" />
      <nav className="pop-tabbar lg:hidden" aria-label="Accès rapide">
        <div className="pop-tabbar-row">
          {LEFT_TABS.map((tab) => (
            <Tab key={tab.to} {...tab} />
          ))}
          <QuickAddMenu variant="bottom" />
          {RIGHT_TABS.map((tab) => (
            <Tab key={tab.to} {...tab} />
          ))}
        </div>
      </nav>
    </>
  )
}
