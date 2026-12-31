import type { SetAside } from '../../lib/spending'
import { formatCurrency } from '../../utils/formatCurrency'

/** « Mis de côté » : la même ligne sur tous les écrans, sous les totaux. Rien à zéro. */
export function SetAsideLine({ setAside, className = '' }: { setAside: SetAside; className?: string }) {
  const { total, invested } = setAside
  if (total === 0 && invested === 0) return null
  const isBack = total < 0

  return (
    <div className={`flex items-center justify-between gap-4 rounded-3xl bg-white px-5 py-4 shadow-sm ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="text-2xl" aria-hidden="true">🐷</span>
        <div className="min-w-0">
          <p className="font-bold text-slate-950">{isBack ? 'Repris de votre épargne' : 'Mis de côté'}</p>
          <p className="text-sm text-slate-600">
            {!isBack && invested > 0 && invested < total && `Dont ${formatCurrency(invested)} investis. `}
            {!isBack && invested > 0 && invested === total && 'En investissements. '}
            {isBack ? 'Compté à part de vos revenus.' : 'Compté à part de vos dépenses.'}
          </p>
        </div>
      </div>
      <p className="tabular shrink-0 text-xl font-black text-slate-950">{formatCurrency(Math.abs(total))}</p>
    </div>
  )
}
