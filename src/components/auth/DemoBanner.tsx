import { useDemoMode } from '../../context/DemoModeContext'

/** Bandeau permanent du mode démo : rappelle que rien n'est enregistré. */
export default function DemoBanner() {
  const { isDemo, exitDemo } = useDemoMode()
  if (!isDemo) return null

  return (
    <div className="sticky top-[env(safe-area-inset-top,0px)] z-40 border-b-2 border-slate-900 bg-amber-300">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <p className="text-sm text-slate-900">
          <span className="font-black">Mode démo</span> — explorez librement,
          avec des chiffres d'exemple. Rien n'est enregistré.
        </p>
        <button
          type="button"
          onClick={exitDemo}
          className="rounded-full bg-emerald-500 px-4 py-1.5 text-sm font-black text-slate-900 shadow-sm transition hover:bg-emerald-400"
        >
          Créer mon carnet — 14 jours offerts
        </button>
      </div>
    </div>
  )
}
