import type { ReactNode } from 'react'

/**
 * Bulle d'info partagée par les graphiques : positionnée en pourcentage de la
 * zone du graphique (qui doit être `relative`), et retournée près des bords
 * pour ne jamais sortir de l'écran.
 */
export default function ChartTooltip({
  x,
  y,
  children,
}: {
  /** Position horizontale, 0–100 % de la largeur. */
  x: number
  /** Position verticale, 0–100 % de la hauteur (pointe de la bulle). */
  y: number
  children: ReactNode
}) {
  const align = x < 22 ? '0%' : x > 78 ? '-100%' : '-50%'

  return (
    <div
      role="status"
      className="pointer-events-none absolute z-20 min-w-[7rem] rounded-2xl border border-slate-900 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 shadow-md"
      style={{ left: `${x}%`, top: `${y}%`, transform: `translate(${align}, calc(-100% - 8px))` }}
    >
      {children}
    </div>
  )
}
