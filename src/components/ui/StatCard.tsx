import type { ReactNode } from 'react'

export type StatTone = 'brand' | 'emerald' | 'blue' | 'rose' | 'amber' | 'violet'

type StatCardProps = {
  title: ReactNode
  value: ReactNode
  description?: ReactNode
  icon?: ReactNode
  variant?: StatTone
}

/** Chiffre clé : même carte pastel dans les trois carnets (voir pop.css). */
export default function StatCard({
  title,
  value,
  description,
  icon,
  variant = 'brand',
}: StatCardProps) {
  return (
    <article className={`pop-stat pop-tone-${variant}`}>
      <div className="min-w-0">
        <p className="pop-stat-label">{title}</p>
        <p className="pop-stat-value">{value}</p>
        {description ? <p className="pop-stat-hint">{description}</p> : null}
      </div>
      {icon ? (
        <span className="pop-stat-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
    </article>
  )
}
