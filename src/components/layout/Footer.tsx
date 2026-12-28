import { Link, useLocation } from 'react-router'

import {
  SUBSCRIPTION_HUB_URL,
  VITRINE_PRICING_URL,
  VITRINE_URL,
} from '../../config/subscription'
import BrandLogo from './BrandLogo'
import ChloePeek from '../playful/ChloePeek'

type FooterLink = { label: string; to: string }

function isExternalLink(to: string) {
  return to.startsWith('http')
}

const FOOTER_SECTIONS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Explorer',
    links: [
      { label: 'Accueil', to: '/' },
      { label: 'Comptes', to: '/comptes' },
      { label: 'Transactions', to: '/transactions' },
      { label: 'Budgets', to: '/budgets' },
      { label: 'Analyse', to: '/statistiques' },
    ],
  },
  {
    title: 'Mon carnet',
    links: [
      { label: 'Objectifs', to: '/objectifs' },
      { label: 'Dettes', to: '/dettes' },
      { label: 'Investissements', to: '/investissements' },
      { label: 'Patrimoine', to: '/patrimoine' },
    ],
  },
  {
    title: 'Les Carnets',
    links: [
      { label: 'La suite', to: VITRINE_URL },
      { label: 'Tarifs', to: VITRINE_PRICING_URL },
      { label: 'Donner mon avis', to: '/avis' },
      { label: 'Mon abonnement', to: SUBSCRIPTION_HUB_URL },
    ],
  },
]

const TRUST_SIGNALS: { icon: string; label: string }[] = [
  { icon: '🔒', label: 'Données privées, sans publicité' },
  { icon: '👥', label: 'Budget à deux possible' },
  { icon: '🗓️', label: '14 jours d’essai gratuit' },
]

export default function Footer() {
  // La page « Avis » note d'où l'on vient, pour situer un « ça ne marche pas ».
  const { pathname } = useLocation()
  return (
    <footer className="relative mt-24 border-t-2 border-slate-900 bg-[#fff6e9] print:hidden">
      <ChloePeek
        className="-top-[5.5rem] right-4 sm:right-10"
        emojis={['💚', '🪙', '🎉']}
        messages={[
          'Tout roule !',
          'Bien géré, ce mois-ci ?',
          'Une pièce pour l’épargne ? 🐷',
          'À bientôt !',
        ]}
      />
      <div className="mx-auto grid grid-cols-1 max-w-6xl gap-10 px-6 py-12 md:grid-cols-[1.2fr_2fr]">
        <div>
          <div className="flex items-center gap-3">
            <BrandLogo
              className="h-11 w-11 shrink-0"
              fallbackTextClassName="text-sm"
            />

            <div>
              <p className="pop-brand-name">Carnet de budget</p>
              <p className="pop-brand-tagline">
                Votre argent, au clair
              </p>
            </div>
          </div>

          <p className="mt-5 max-w-sm text-sm leading-6 text-slate-600">
            Vos comptes, vos dépenses, vos budgets par catégorie et votre
            épargne, sans formules à écrire ni tableur à tenir à jour.
          </p>

          <ul className="mt-6 space-y-2">
            {TRUST_SIGNALS.map((signal) => (
              <li
                key={signal.label}
                className="flex items-center gap-2 text-sm font-semibold text-slate-600"
              >
                <span aria-hidden className="text-base">
                  {signal.icon}
                </span>
                {signal.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {FOOTER_SECTIONS.map((section) => (
            <nav key={section.title} aria-label={section.title}>
              <p className="text-xs font-black uppercase tracking-[0.12em] text-emerald-700">
                {section.title}
              </p>

              <ul className="mt-4 space-y-2.5">
                {section.links.map((link, index) =>
                  isExternalLink(link.to) ? (
                    <li key={`${link.label}-${index}`}>
                      <a
                        href={link.to}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-bold text-slate-600 transition hover:text-emerald-700"
                      >
                        {link.label}
                      </a>
                    </li>
                  ) : (
                    <li key={`${link.label}-${index}`}>
                      <Link
                        to={link.to}
                        state={link.to === '/avis' ? { from: pathname } : undefined}
                        className="text-sm font-bold text-slate-600 transition hover:text-emerald-700"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ),
                )}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="border-t border-stone-200">
        <p className="mx-auto max-w-6xl px-6 py-4 text-sm text-slate-500">
          © 2026 Carnet de budget
        </p>
      </div>
    </footer>
  )
}
