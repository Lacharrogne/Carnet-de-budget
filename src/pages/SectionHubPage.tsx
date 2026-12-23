import { Link } from 'react-router'

import type { SectionHub } from '../data/sectionHubs'

type SectionHubPageProps = {
  hub: SectionHub
}

export default function SectionHubPage({ hub }: SectionHubPageProps) {
  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="pop-hero">
        <div className="relative max-w-2xl">
          <p className="pop-eyebrow">
            {hub.eyebrow}
          </p>
          <h1 className="pop-title mt-2">
            {hub.title}
          </h1>
          <p className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">
            {hub.description}
          </p>
        </div>
      </section>

      {/* Cartes */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {hub.cards.map((card) => {
          const Icon = card.icon

          return (
            <Link
              key={card.to}
              to={card.to}
              className="group flex flex-col rounded-3xl bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-6"
            >
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-[1.5px] ring-slate-900 ${card.iconClass}`}
              >
                <Icon className="h-5 w-5" />
              </span>

              <h2 className="mt-4 text-xl text-slate-950">
                {card.label}
              </h2>

              <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">
                {card.description}
              </p>

              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-black text-emerald-700">
                Ouvrir
                <span
                  aria-hidden="true"
                  className="transition group-hover:translate-x-0.5"
                >
                  →
                </span>
              </span>
            </Link>
          )
        })}
      </section>
    </div>
  )
}
