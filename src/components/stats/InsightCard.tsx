import { type Insight } from './statsHelpers'

export function InsightCard({ insight }: { insight: Insight }) {
  const variants = {
    emerald: 'border-slate-900 bg-emerald-100 text-emerald-900 shadow-md',
    blue: 'border-slate-900 bg-blue-100 text-blue-900 shadow-md',
    rose: 'border-slate-900 bg-rose-100 text-rose-900 shadow-md',
    amber: 'border-slate-900 bg-amber-100 text-amber-900 shadow-md',
    violet: 'border-slate-900 bg-violet-100 text-violet-900 shadow-md',
  }

  return (
    <article className={`rounded-2xl border p-4 ${variants[insight.variant]}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-black">{insight.title}</p>
          <p className="mt-2 text-2xl font-black">{insight.value}</p>
          <p className="mt-2 text-sm leading-5 opacity-90">
            {insight.description}
          </p>
        </div>

        <div className="rounded-2xl bg-white/70 p-3">{insight.icon}</div>
      </div>
    </article>
  )
}
